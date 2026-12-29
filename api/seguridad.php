<?php
/* El historial de las placas de Seguridad Pública (seguridad.html).
 *
 * Cada descarga deja una: el titular, cómo estaban puestas las fotos, y las
 * fotos, para poder abrirla en cualquier equipo y volver a bajarla.
 *
 * Va aparte de las placas del editor, con su tabla y su carpeta: así
 * «Liberar espacio», que limpia fotos/, no la toca nunca, y esto no puede
 * tocar nada de lo que está programado.
 *
 * GET               las últimas, sin las fotos. ?antes=ID trae las anteriores
 * GET    ?id=       una entera, para abrirla
 * POST              formulario: datos (JSON), mini, foto0, foto1, foto2
 * DELETE ?id=       la borra quien la hizo o quien administra */

declare(strict_types=1);
require_once __DIR__ . '/lib.php';
cargar_config();
$quien = exigir_clave();

const CARPETA = 'seguridad-archivo';
const POR_PAGINA = 24;
const CUANTAS = [1 => 1, 2 => 2, 3 => 3, 4 => 2];   // fotos que lleva cada diseño
const TOPE_FOTO = 8 * 1024 * 1024;

function crear_tabla(): void {
    bd()->exec("CREATE TABLE IF NOT EXISTS seguridad (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        usuario_id  INT          NULL,
        titulo      VARCHAR(600) NOT NULL DEFAULT '',
        datos       TEXT         NOT NULL,
        mini        VARCHAR(80)  NOT NULL DEFAULT '',
        creada      DATETIME     NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
}

/* La tabla se crea sola la primera vez que hace falta y no en cada pedido. */
function consulta(string $sql, array $valores = []): PDOStatement {
    try {
        $st = bd()->prepare($sql);
        $st->execute($valores);
    } catch (PDOException $e) {
        if ($e->getCode() !== '42S02') throw $e;
        crear_tabla();
        $st = bd()->prepare($sql);
        $st->execute($valores);
    }
    return $st;
}

function puede_borrar(array $quien, ?int $autor): bool {
    return $quien['sitio'] || $quien['rol'] === 'admin' || ($autor !== null && $autor === (int) $quien['id']);
}

function ruta(string $archivo): string { return CARPETA . '/' . $archivo; }

/* Guarda una imagen del formulario y devuelve su nombre. Se mira qué es de
   verdad: el nombre y el tipo que dice el navegador no sirven. */
function guardar_imagen(string $campo, string $dir): string {
    $f = $_FILES[$campo] ?? null;
    if (!$f || is_array($f['error']) || $f['error'] !== UPLOAD_ERR_OK) {
        throw new InvalidArgumentException('No llegó una de las imágenes');
    }
    if ($f['size'] > TOPE_FOTO) throw new InvalidArgumentException('Una de las fotos pesa demasiado');
    if ((@getimagesize($f['tmp_name'])['mime'] ?? '') !== 'image/jpeg') {
        throw new InvalidArgumentException('Una de las imágenes no es una foto');
    }
    $nombre = gmdate('Ymd') . '-' . bin2hex(random_bytes(8)) . '.jpg';
    if (!@move_uploaded_file($f['tmp_name'], $dir . '/' . $nombre)) {
        throw new RuntimeException('No se pudo guardar en ' . CARPETA . '/. Revisá los permisos (755).');
    }
    @chmod($dir . '/' . $nombre, 0644);
    return $nombre;
}

$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
try {
    if ($metodo === 'GET' && isset($_GET['id'])) {
        $f = consulta('SELECT id, titulo, datos FROM seguridad WHERE id = ?', [(int) $_GET['id']])->fetch();
        if (!$f) responder(['error' => 'Esa placa ya no está en el historial'], 404);
        $d = json_decode($f['datos'], true) ?: [];
        foreach ($d['fotos'] as &$foto) $foto['ruta'] = ruta($foto['archivo']);
        responder(['id' => (int) $f['id'], 'titulo' => $f['titulo'], 'diseno' => $d['diseno'], 'fotos' => $d['fotos']]);
    }

    if ($metodo === 'GET') {
        $antes = max(0, (int) ($_GET['antes'] ?? 0));
        // una de más, para saber si quedan
        $filas = consulta('SELECT s.id, s.usuario_id, s.titulo, s.mini, s.creada, u.nombre AS quien
                           FROM seguridad s LEFT JOIN usuarios u ON u.id = s.usuario_id'
                          . ($antes ? ' WHERE s.id < ?' : '')
                          . ' ORDER BY s.id DESC LIMIT ' . (POR_PAGINA + 1), $antes ? [$antes] : [])->fetchAll();
        responder([
            'hayMas' => count($filas) > POR_PAGINA,
            'placas' => array_map(static fn($f) => [
                'id' => (int) $f['id'], 'titulo' => $f['titulo'], 'mini' => ruta($f['mini']),
                'quien' => $f['quien'], 'creada' => iso_utc($f['creada']),
                'borrable' => puede_borrar($quien, $f['usuario_id'] !== null ? (int) $f['usuario_id'] : null),
            ], array_slice($filas, 0, POR_PAGINA)),
        ]);
    }

    if ($metodo === 'POST') {
        // si pasa el post_max_size, PHP descarta todo y no avisa
        if (!$_POST && !$_FILES) responder(['error' => 'El servidor rechazó el envío: las fotos pesan demasiado'], 413);
        $d = json_decode((string) ($_POST['datos'] ?? ''), true);
        $diseno = is_array($d) ? (int) ($d['diseno'] ?? 0) : 0;
        $lleva = CUANTAS[$diseno] ?? 0;
        if (!$lleva || !is_array($d['fotos'] ?? null) || count($d['fotos']) !== $lleva) {
            responder(['error' => 'La placa llegó incompleta'], 400);
        }
        [$dir] = carpeta(CARPETA);
        $guardados = [];
        try {
            $mini = $guardados[] = guardar_imagen('mini', $dir);
            $fotos = [];
            for ($i = 0; $i < $lleva; $i++) {
                $v = (array) ($d['fotos'][$i] ?? []);
                $archivo = $guardados[] = guardar_imagen('foto' . $i, $dir);
                $fotos[] = ['archivo' => $archivo,
                            'x' => min(100.0, max(0.0, (float) ($v['x'] ?? 50))),
                            'y' => min(100.0, max(0.0, (float) ($v['y'] ?? 50))),
                            'zoom' => min(4.0, max(1.0, (float) ($v['zoom'] ?? 1)))];
            }
            consulta('INSERT INTO seguridad (usuario_id, titulo, datos, mini, creada) VALUES (?, ?, ?, ?, ?)', [
                $quien['sitio'] ? null : (int) $quien['id'], mb_substr((string) ($d['titulo'] ?? ''), 0, 600),
                json_encode(['diseno' => $diseno, 'fotos' => $fotos]), $mini, ahora_utc(),
            ]);
        } catch (Throwable $e) {
            // a medias no queda nada
            foreach ($guardados as $n) @unlink($dir . '/' . $n);
            throw $e;
        }
        responder(['ok' => true, 'id' => (int) bd()->lastInsertId()]);
    }

    if ($metodo === 'DELETE') {
        $id = (int) ($_GET['id'] ?? 0);
        $f = consulta('SELECT usuario_id, datos, mini FROM seguridad WHERE id = ?', [$id])->fetch();
        if (!$f) responder(['ok' => true]);
        if (!puede_borrar($quien, $f['usuario_id'] !== null ? (int) $f['usuario_id'] : null)) {
            responder(['error' => 'Solo la puede borrar quien la hizo o quien administra el equipo'], 403);
        }
        consulta('DELETE FROM seguridad WHERE id = ?', [$id]);
        [$dir] = carpeta(CARPETA);
        $archivos = array_column(json_decode($f['datos'], true)['fotos'] ?? [], 'archivo');
        foreach ([...$archivos, $f['mini']] as $n) if ($n !== '') @unlink($dir . '/' . basename($n));
        responder(['ok' => true]);
    }
    responder(['error' => 'Método no soportado'], 405);
} catch (InvalidArgumentException $e) {
    responder(['error' => $e->getMessage()], 400);
} catch (Throwable $e) {
    responder(['error' => $e->getMessage()], 500);
}
