<?php
// =====================================================
// API UNIFICADA - MESA DE AYUDA VIRTUAL
// Maneja todas las peticiones del sistema
// =====================================================

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// 1. CONEXIÓN A LA BASE DE DATOS
$host = "localhost";
$user = "root";
$pass = "";
$db   = "mesa_ayuda_sti";

$conn = new mysqli($host, $user, $pass, $db);
if ($conn->connect_error) {
    echo json_encode(["success" => false, "message" => "Error de conexión a la base de datos"]);
    exit;
}
$conn->set_charset("utf8mb4");

// 2. OBTENER ACCIÓN Y DATOS
$action = $_REQUEST['action'] ?? '';
$data = json_decode(file_get_contents("php://input"), true) ?? [];

// 3. RUTEO DE ACCIONES
switch ($action) {

    // 🔐 LOGIN
    case 'login':
        $email = $conn->real_escape_string($data['email']);
        $pass  = $conn->real_escape_string($data['password']);
        $rol   = $conn->real_escape_string($data['rol']);

        $sql = "SELECT id, nombre, email, rol FROM usuarios 
                WHERE email='$email' AND password='$pass' AND rol='$rol'";
        $res = $conn->query($sql);

        if ($res->num_rows > 0) {
            echo json_encode(["success" => true, "usuario" => $res->fetch_assoc()]);
        } else {
            echo json_encode(["success" => false, "message" => "Credenciales incorrectas"]);
        }
        break;

    // 📝 REGISTRO DE USUARIO
    case 'registrar':
        $nombre = $conn->real_escape_string($data['nombre']);
        $email  = $conn->real_escape_string($data['email']);
        $pass   = $conn->real_escape_string($data['password']);
        $rol    = $conn->real_escape_string($data['rol'] ?? 'cliente');
        $tel    = $conn->real_escape_string($data['telefono'] ?? '');

        $check = $conn->query("SELECT id FROM usuarios WHERE email='$email'");
        if ($check->num_rows > 0) {
            echo json_encode(["success" => false, "message" => "El correo ya está registrado"]);
        } else {
            $sql = "INSERT INTO usuarios (nombre, email, password, rol, telefono) 
                    VALUES ('$nombre', '$email', '$pass', '$rol', '$tel')";
            if ($conn->query($sql)) {
                echo json_encode(["success" => true, "message" => "Usuario registrado exitosamente"]);
            } else {
                echo json_encode(["success" => false, "message" => "Error al registrar usuario"]);
            }
        }
        break;

    // ️ OBTENER SERVICIOS
    case 'get_servicios':
        $res = $conn->query("SELECT * FROM servicios ORDER BY id");
        $servicios = [];
        while ($row = $res->fetch_assoc()) $servicios[] = $row;
        echo json_encode($servicios);
        break;

    // 📋 CREAR TICKET
    case 'crear_ticket':
        $uid    = intval($data['usuario_id']);
        $sid    = intval($data['servicio_id']);
        $prio   = $conn->real_escape_string($data['prioridad']);
        $asunto = $conn->real_escape_string($data['asunto']);
        $desc   = $conn->real_escape_string($data['descripcion']);
        $equipo = $conn->real_escape_string($data['equipo']);
        $costo  = floatval($data['costo']);
        $codigo = 'TK-' . str_pad(rand(1, 9999), 4, '0', STR_PAD_LEFT);

        $sql = "INSERT INTO tickets (codigo, usuario_id, servicio_id, prioridad, asunto, descripcion, equipo, costo, estado) 
                VALUES ('$codigo', $uid, $sid, '$prio', '$asunto', '$desc', '$equipo', $costo, 'pendiente_pago')";
        
        if ($conn->query($sql)) {
            $ticket_id = $conn->insert_id;
            $conn->query("INSERT INTO notificaciones (usuario_id, titulo, mensaje) 
                          VALUES (1, 'Nuevo Ticket', 'Se creó el ticket $codigo: $asunto')");
            echo json_encode(["success" => true, "ticket_id" => $ticket_id, "codigo" => $codigo, "costo" => $costo]);
        } else {
            echo json_encode(["success" => false, "message" => $conn->error]);
        }
        break;

    //  PROCESAR PAGO
    case 'pagar':
        $tid = intval($data['ticket_id']);
        $cid = intval($data['cliente_id']);
        $met = $conn->real_escape_string($data['metodo']);
        $ref = $conn->real_escape_string($data['referencia']);
        $mon = floatval($data['monto']);

        $sql = "INSERT INTO pagos (ticket_id, cliente_id, metodo, referencia, monto) 
                VALUES ($tid, $cid, '$met', '$ref', $mon)";
                
        if ($conn->query($sql)) {
            $conn->query("UPDATE tickets SET estado='pagado' WHERE id=$tid");
            $conn->query("INSERT INTO notificaciones (usuario_id, titulo, mensaje) 
                          VALUES (1, 'Pago Confirmado', 'Ticket #$tid pagado: S/ $mon')");
            echo json_encode(["success" => true]);
        } else {
            echo json_encode(["success" => false, "message" => $conn->error]);
        }
        break;

    //  OBTENER TICKETS
    case 'get_tickets':
        $tipo = $_GET['tipo'] ?? 'todos';
        $uid  = intval($_GET['usuario_id'] ?? 0);

        if ($tipo == 'usuario' && $uid > 0) {
            $sql = "SELECT t.*, s.nombre as servicio_nombre 
                    FROM tickets t LEFT JOIN servicios s ON t.servicio_id = s.id 
                    WHERE t.usuario_id = $uid ORDER BY t.id DESC";
        } elseif ($tipo == 'tecnico' && $uid > 0) {
            $sql = "SELECT t.*, s.nombre as servicio_nombre, u.nombre as cliente_nombre 
                    FROM tickets t 
                    LEFT JOIN servicios s ON t.servicio_id = s.id 
                    LEFT JOIN usuarios u ON t.usuario_id = u.id 
                    WHERE t.tecnico_id = $uid AND t.estado != 'cerrado' ORDER BY t.id DESC";
        } else {
            $sql = "SELECT t.*, s.nombre as servicio_nombre, u.nombre as cliente_nombre, tec.nombre as tecnico_nombre 
                    FROM tickets t 
                    LEFT JOIN servicios s ON t.servicio_id = s.id 
                    LEFT JOIN usuarios u ON t.usuario_id = u.id 
                    LEFT JOIN usuarios tec ON t.tecnico_id = tec.id 
                    ORDER BY t.id DESC";
        }
        
        $res = $conn->query($sql);
        $tickets = [];
        while ($row = $res->fetch_assoc()) $tickets[] = $row;
        echo json_encode($tickets);
        break;

    //  ACTUALIZAR TICKET
    case 'actualizar_ticket':
        $tid        = intval($data['ticket_id']);
        $estado     = $conn->real_escape_string($data['estado']);
        $tecnico_id = intval($data['tecnico_id'] ?? 0);
        $diagnostico = $conn->real_escape_string($data['diagnostico'] ?? '');
        $solucion   = $conn->real_escape_string($data['solucion'] ?? '');
        $anydesk_id = $conn->real_escape_string($data['anydesk_id'] ?? '');

        $sql = "UPDATE tickets SET estado='$estado'";
        if ($tecnico_id > 0) $sql .= ", tecnico_id=$tecnico_id";
        if ($diagnostico) $sql .= ", diagnostico='$diagnostico'";
        if ($solucion) $sql .= ", solucion='$solucion'";
        if ($anydesk_id) $sql .= ", anydesk_id='$anydesk_id'";
        $sql .= " WHERE id=$tid";

        if ($conn->query($sql)) {
            $cliente_id = $conn->query("SELECT usuario_id FROM tickets WHERE id=$tid")->fetch_assoc()['usuario_id'];
            $conn->query("INSERT INTO notificaciones (usuario_id, titulo, mensaje) 
                          VALUES ($cliente_id, 'Ticket Actualizado', 'Tu ticket #$tid cambió a: $estado')");
            echo json_encode(["success" => true]);
        } else {
            echo json_encode(["success" => false, "message" => $conn->error]);
        }
        break;

    // 👥 OBTENER TÉCNICOS
    case 'get_tecnicos':
        $res = $conn->query("SELECT id, nombre FROM usuarios WHERE rol='tecnico'");
        $tecnicos = [];
        while ($row = $res->fetch_assoc()) $tecnicos[] = $row;
        echo json_encode($tecnicos);
        break;

    // 💻 ANYDESK
    case 'anydesk_session':
        $tid = intval($data['ticket_id']);
        $tecnico_id = intval($data['tecnico_id']);
        
        $anydesk_id = 'ANY-' . strtoupper(substr(md5($tid . time()), 0, 9));
        
        $conn->query("UPDATE tickets SET anydesk_id='$anydesk_id' WHERE id=$tid");
        
        $cliente_id = $conn->query("SELECT usuario_id FROM tickets WHERE id=$tid")->fetch_assoc()['usuario_id'];
        $conn->query("INSERT INTO notificaciones (usuario_id, titulo, mensaje) 
                      VALUES ($cliente_id, 'Soporte Remoto', 'El técnico iniciará sesión remota. ID: $anydesk_id')");
        
        echo json_encode([
            "success" => true,
            "anydesk_id" => $anydesk_id,
            "anydesk_link" => "https://anydesk.com/es/downloads/thank-you?dv=win_exe",
            "message" => "Sesión AnyDesk generada"
        ]);
        break;

    //  NOTIFICACIONES
    case 'get_notificaciones':
        $uid = intval($_GET['usuario_id'] ?? 0);
        $res = $conn->query("SELECT * FROM notificaciones WHERE usuario_id=$uid ORDER BY id DESC LIMIT 20");
        $notifs = [];
        while ($row = $res->fetch_assoc()) $notifs[] = $row;
        echo json_encode($notifs);
        break;

    default:
        echo json_encode(["success" => false, "message" => "Acción no válida"]);
}

$conn->close();
?>