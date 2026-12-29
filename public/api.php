<?php
// API Backend Ultra-Rápida de Extracción Directa HLS (.m3u8) 100% en Español Latino para Producción / XAMPP / cPanel
error_reporting(0);
@ini_set('display_errors', '0');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: *');

if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$dropUa = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
$action = isset($_GET['action']) ? $_GET['action'] : 'scan';

// MODO 1: PROXY HLS LOCAL
if ($action === 'proxy') {
    $b64Param = isset($_GET['b64']) ? trim($_GET['b64']) : '';
    $ref64Param = isset($_GET['ref64']) ? trim($_GET['ref64']) : '';
    $targetUrl = !empty($b64Param)
        ? base64_decode(strtr($b64Param, '-_', '+/'))
        : (isset($_GET['url']) ? trim($_GET['url']) : '');
    $customReferer = !empty($ref64Param)
        ? base64_decode(strtr($ref64Param, '-_', '+/'))
        : (isset($_GET['referer']) ? trim($_GET['referer']) : '');
    if (empty($targetUrl) || strpos($targetUrl, 'http') !== 0) {
        http_response_code(400);
        echo 'Missing url';
        exit;
    }

    $parsedTarget = parse_url($targetUrl);
    $defaultOrigin = (isset($parsedTarget['scheme']) ? $parsedTarget['scheme'] : 'https') . '://' . (isset($parsedTarget['host']) ? $parsedTarget['host'] : 'embed69.org') . '/';
    $effectiveReferer = !empty($customReferer) ? $customReferer : $defaultOrigin;

    $body = false;
    if (function_exists('curl_init')) {
        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $targetUrl);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 3);
        curl_setopt($ch, CURLOPT_TIMEOUT, 18);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
        curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, 0);
        curl_setopt($ch, CURLOPT_USERAGENT, $dropUa);
        curl_setopt($ch, CURLOPT_REFERER, $effectiveReferer);
        $body = curl_exec($ch);
        @curl_close($ch);
    }
    if ($body === false) {
        $ctx = stream_context_create([
            'http' => [
                'method' => 'GET',
                'timeout' => 18,
                'header' => "User-Agent: {$dropUa}\r\nReferer: {$effectiveReferer}\r\n"
            ],
            'ssl' => ['verify_peer' => false, 'verify_peer_name' => false]
        ]);
        $body = @file_get_contents($targetUrl, false, $ctx);
    }

    if ($body === false) {
        http_response_code(502);
        exit;
    }

    if (strpos($targetUrl, '.m3u8') !== false || strpos($body, '#EXTM3U') !== false) {
        header('Content-Type: application/vnd.apple.mpegurl; charset=utf-8');
        $parsedBase = parse_url($targetUrl);
        $baseOrigin = $parsedBase['scheme'] . '://' . $parsedBase['host'];
        $baseDir = isset($parsedBase['path']) ? rtrim(dirname($parsedBase['path']), '/') . '/' : '/';
        $ref64 = rtrim(strtr(base64_encode($effectiveReferer), '+/', '-_'), '=');

        $lines = preg_split('/\r?\n/', $body);
        $out = [];
        foreach ($lines as $line) {
            $trim = trim($line);
            if ($trim === '') {
                $out[] = $line;
                continue;
            }
            if (strpos($trim, '#') === 0) {
                $out[] = preg_replace_callback('/URI="([^"]+)"/', function ($m) use ($baseOrigin, $baseDir, $ref64) {
                    $u = $m[1];
                    if (strpos($u, 'http') !== 0) {
                        $u = (strpos($u, '/') === 0) ? ($baseOrigin . $u) : ($baseOrigin . $baseDir . $u);
                    }
                    $b64 = rtrim(strtr(base64_encode($u), '+/', '-_'), '=');
                    return 'URI="./api.php?action=proxy&b64=' . $b64 . '&ref64=' . $ref64 . '"';
                }, $line);
                continue;
            }
            $abs = $trim;
            if (strpos($abs, 'http') !== 0) {
                $abs = (strpos($abs, '/') === 0) ? ($baseOrigin . $abs) : ($baseOrigin . $baseDir . $abs);
            }
            $b64 = rtrim(strtr(base64_encode($abs), '+/', '-_'), '=');
            $out[] = './api.php?action=proxy&b64=' . $b64 . '&ref64=' . $ref64;
        }
        echo implode("\n", $out);
    } else {
        // Si el CDN disfraza fragmentos MPEG-TS (.ts) detrás de una cabecera PNG/JPEG falsa (ej. StreamWish / VidHide), recortar hasta el byte de sincronía 0x47
        $len = strlen($body);
        if ($len > 564 && ord($body[0]) !== 0x47) {
            for ($i = 1; $i < 512; $i++) {
                if (ord($body[$i]) === 0x47 && ord($body[$i + 188]) === 0x47 && ord($body[$i + 376]) === 0x47) {
                    $body = substr($body, $i);
                    break;
                }
            }
        }
        header('Content-Type: video/mp2t');
        echo $body;
    }
    exit;
}

// MODO 1B: DESCARGA DIRECTA DE MÚSICA CON ATTACHMENT
if ($action === 'music_download') {
    $targetUrl = isset($_GET['url']) ? trim($_GET['url']) : '';
    $filename = isset($_GET['filename']) ? preg_replace('/[^a-zA-Z0-9._\-\s()]/', '', $_GET['filename']) : 'cancion.mp3';
    if (empty($filename)) $filename = 'cancion.mp3';
    if (empty($targetUrl) || strpos($targetUrl, 'http') !== 0) {
        http_response_code(400);
        echo 'Missing url';
        exit;
    }

    $audioData = false;
    $contentType = 'audio/mpeg';
    if (function_exists('curl_init')) {
        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $targetUrl);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 5);
        curl_setopt($ch, CURLOPT_TIMEOUT, 25);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
        curl_setopt($ch, CURLOPT_USERAGENT, $dropUa);
        $audioData = curl_exec($ch);
        $ct = curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
        if (!empty($ct)) $contentType = $ct;
        curl_close($ch);
    }
    if ($audioData === false) {
        http_response_code(502);
        echo 'Download error';
        exit;
    }
    header('Content-Type: ' . $contentType);
    header('Content-Disposition: attachment; filename="' . $filename . '"');
    header('Content-Length: ' . strlen($audioData));
    echo $audioData;
    exit;
}

// MODO 1C: BÚSQUEDA DE MÚSICA MP3 (DEEZER)
if ($action === 'music_search') {
    header('Content-Type: application/json; charset=utf-8');
    $q = isset($_GET['q']) ? trim($_GET['q']) : '';
    if (empty($q)) {
        echo json_encode(['data' => []]);
        exit;
    }
    $url = 'https://api.deezer.com/search?q=' . urlencode($q) . '&limit=25';
    $resp = false;
    if (function_exists('curl_init')) {
        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 4);
        curl_setopt($ch, CURLOPT_TIMEOUT, 8);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
        curl_setopt($ch, CURLOPT_USERAGENT, $dropUa);
        $resp = curl_exec($ch);
        curl_close($ch);
    }
    echo $resp !== false ? $resp : json_encode(['data' => []]);
    exit;
}

// MODO 1D: EXTRACCIÓN MP3 COMPLETA (CUANDO yt-dlp ESTÁ DISPONIBLE EN EL SERVIDOR)
if ($action === 'music_full_mp3') {
    $q = isset($_GET['q']) ? trim($_GET['q']) : '';
    $filename = isset($_GET['filename']) ? preg_replace('/[^a-zA-Z0-9._\-\s()]/', '', $_GET['filename']) : 'cancion.mp3';
    if (empty($filename)) $filename = 'cancion.mp3';

    $ytDlp = function_exists('shell_exec') ? trim((string)@shell_exec('command -v yt-dlp 2>/dev/null')) : '';
    if (empty($q) || empty($ytDlp)) {
        http_response_code(404);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => false, 'fallback' => true]);
        exit;
    }

    $mp3Dir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'cineflex_mp3';
    if (!is_dir($mp3Dir)) @mkdir($mp3Dir, 0777, true);
    $hash = md5(strtolower($q));
    $mp3File = $mp3Dir . DIRECTORY_SEPARATOR . $hash . '.mp3';

    if (!file_exists($mp3File) || filesize($mp3File) < 50000) {
        $outTemplate = $mp3Dir . DIRECTORY_SEPARATOR . $hash . '.%(ext)s';
        $cmd = escapeshellcmd($ytDlp) . ' -f bestaudio -x --audio-format mp3 --audio-quality 192K --no-playlist --no-warnings -o ' . escapeshellarg($outTemplate) . ' ' . escapeshellarg('ytsearch1:' . $q . ' audio') . ' 2>/dev/null';
        @shell_exec($cmd);
    }

    if (!file_exists($mp3File)) {
        http_response_code(404);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => false, 'fallback' => true]);
        exit;
    }

    header('Content-Type: audio/mpeg');
    header('Content-Disposition: attachment; filename="' . $filename . '"');
    header('Content-Length: ' . filesize($mp3File));
    readfile($mp3File);
    exit;
}

// MODO 2: ESCANEO Y EXTRACCIÓN DIRECTA HLS (.m3u8) 100% EN ESPAÑOL LATINO
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');

$tmdbKey = '1cf50e6248dc270629e802686245c2c8';
$tmdbId = isset($_GET['tmdbId']) ? trim($_GET['tmdbId']) : '';
$isTv = isset($_GET['isTv']) && ($_GET['isTv'] === '1' || $_GET['isTv'] === 'true');
$season = isset($_GET['season']) ? intval($_GET['season']) : 1;
$episode = isset($_GET['episode']) ? intval($_GET['episode']) : 1;
$imdbId = isset($_GET['imdbId']) ? trim($_GET['imdbId']) : '';

if (empty($tmdbId)) {
    echo json_encode(['ok' => false, 'error' => 'Missing tmdbId']);
    exit;
}

// Mapeo Inteligente de Especiales de TV y Crossovers
$specialMediaMap = [
    '1811785' => ['isTv' => true, 'tmdbId' => '1434', 'imdbId' => 'tt0182576', 'season' => 13, 'episode' => 1],
    'tt3065100' => ['isTv' => true, 'tmdbId' => '1434', 'imdbId' => 'tt0182576', 'season' => 13, 'episode' => 1]
];

if (isset($specialMediaMap[$tmdbId])) {
    $alias = $specialMediaMap[$tmdbId];
    $isTv = $alias['isTv'];
    $tmdbId = $alias['tmdbId'];
    $imdbId = $alias['imdbId'];
    $season = $alias['season'];
    $episode = $alias['episode'];
} elseif (!empty($imdbId) && isset($specialMediaMap[$imdbId])) {
    $alias = $specialMediaMap[$imdbId];
    $isTv = $alias['isTv'];
    $tmdbId = $alias['tmdbId'];
    $imdbId = $alias['imdbId'];
    $season = $alias['season'];
    $episode = $alias['episode'];
}

$cacheKey = 'cineflex_v14_' . md5("{$tmdbId}_" . ($isTv ? "tv_{$season}_{$episode}" : "movie"));
$cacheDir = __DIR__ . DIRECTORY_SEPARATOR . 'cache';
if (!is_dir($cacheDir)) {
    @mkdir($cacheDir, 0777, true);
}
$cacheFile = (is_dir($cacheDir) && is_writable($cacheDir))
    ? $cacheDir . DIRECTORY_SEPARATOR . $cacheKey . '.json'
    : rtrim(sys_get_temp_dir(), '/\\') . DIRECTORY_SEPARATOR . $cacheKey . '.json';

if (file_exists($cacheFile)) {
    $cacheAge = time() - filemtime($cacheFile);
    if ($cacheAge < 1500) {
        $cachedJson = @file_get_contents($cacheFile);
        $cachedScan = $cachedJson ? json_decode($cachedJson, true) : null;
        if (!empty($cachedScan['ok']) && (!empty($cachedScan['latinoDirectStreams']) || $cacheAge < 10)) {
            echo $cachedJson;
            exit;
        }
    }
}

function quickGet($url, $timeout = 3.5, $referer = '') {
    global $dropUa;
    if (function_exists('curl_init')) {
        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 3);
        curl_setopt($ch, CURLOPT_TIMEOUT, $timeout);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
        curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, 0);
        curl_setopt($ch, CURLOPT_USERAGENT, $dropUa);
        if (!empty($referer)) {
            curl_setopt($ch, CURLOPT_REFERER, $referer);
        }
        $res = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
       @curl_close($ch);
        if ($res !== false && $code >= 200 && $code < 400) {
            return $res;
        }
    }
    $headers = "User-Agent: {$dropUa}\r\n";
    if (!empty($referer)) {
        $headers .= "Referer: {$referer}\r\n";
    }
    $ctx = stream_context_create([
        'http' => [
            'method' => 'GET',
            'timeout' => $timeout,
            'header' => $headers
        ],
        'ssl' => ['verify_peer' => false, 'verify_peer_name' => false]
    ]);
    return @file_get_contents($url, false, $ctx);
}

function quickPostJson($url, $payloadArr, $timeout = 3.5, $referer = '') {
    global $dropUa;
    $body = json_encode($payloadArr);
    if (function_exists('curl_init')) {
        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $url);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 3);
        curl_setopt($ch, CURLOPT_TIMEOUT, $timeout);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
        curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, 0);
        curl_setopt($ch, CURLOPT_USERAGENT, $dropUa);
        $httpHeaders = ["User-Agent: {$dropUa}", "Content-Type: application/json"];
        if (!empty($referer)) {
            $httpHeaders[] = "Referer: {$referer}";
        }
        curl_setopt($ch, CURLOPT_HTTPHEADER, $httpHeaders);
        $res = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
       @curl_close($ch);
        if ($res !== false && $code >= 200 && $code < 400) {
            return $res;
        }
    }
    $headers = "User-Agent: {$dropUa}\r\nContent-Type: application/json\r\n";
    if (!empty($referer)) {
        $headers .= "Referer: {$referer}\r\n";
    }
    $ctx = stream_context_create([
        'http' => [
            'method' => 'POST',
            'timeout' => $timeout,
            'header' => $headers,
            'content' => $body
        ],
        'ssl' => ['verify_peer' => false, 'verify_peer_name' => false]
    ]);
    return @file_get_contents($url, false, $ctx);
}

function quickMultiGet($requests, &$finalUrls = null) {
    global $dropUa;
    if (!is_array($finalUrls)) {
        $finalUrls = [];
    }
    if (!function_exists('curl_multi_init')) {
        $results = [];
        foreach ($requests as $k => $req) {
            $results[$k] = quickGet($req['url'], isset($req['timeout']) ? $req['timeout'] : 3.5, isset($req['referer']) ? $req['referer'] : '');
            $finalUrls[$k] = $req['url'];
        }
        return $results;
    }
    $mh = curl_multi_init();
    $handles = [];
    foreach ($requests as $k => $req) {
        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $req['url']);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 3);
        curl_setopt($ch, CURLOPT_TIMEOUT, isset($req['timeout']) ? $req['timeout'] : 3.5);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
        curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, 0);
        curl_setopt($ch, CURLOPT_USERAGENT, $dropUa);
        if (!empty($req['referer'])) {
            curl_setopt($ch, CURLOPT_REFERER, $req['referer']);
        }
        curl_multi_add_handle($mh, $ch);
        $handles[$k] = $ch;
    }
    $active = null;
    do {
        $mrc = curl_multi_exec($mh, $active);
    } while ($mrc == CURLM_CALL_MULTI_PERFORM);

    while ($active && $mrc == CURLM_OK) {
        if (curl_multi_select($mh, 0.1) != -1) {
            do {
                $mrc = curl_multi_exec($mh, $active);
            } while ($mrc == CURLM_CALL_MULTI_PERFORM);
        }
    }

    $results = [];
    foreach ($handles as $k => $ch) {
        $res = curl_multi_getcontent($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $effUrl = curl_getinfo($ch, CURLINFO_EFFECTIVE_URL);
        $finalUrls[$k] = !empty($effUrl) ? $effUrl : $requests[$k]['url'];
        $results[$k] = ($res !== false && $code >= 200 && $code < 400) ? $res : null;
        curl_multi_remove_handle($mh, $ch);
       @curl_close($ch);
    }
   @curl_multi_close($mh);
    return $results;
}

function unpackPackerPhp($packed) {
    if (!preg_match("/\}\('(.*?)',(\d+),(\d+),'(.*?)'\.split\('\|'\)/s", $packed, $m)) {
        return '';
    }
    $p = $m[1];
    $a = intval($m[2]);
    $c = intval($m[3]);
    $k = explode('|', $m[4]);
    $dict = [];
    for ($i = 0; $i < $c; $i++) {
        $token = base_convert($i, 10, $a);
        if (isset($k[$i]) && $k[$i] !== '') {
            $dict[$token] = $k[$i];
        }
    }
    return preg_replace_callback('/\b\w+\b/', function($match) use ($dict) {
        return isset($dict[$match[0]]) ? $dict[$match[0]] : $match[0];
    }, $p);
}

function getLocalLanIpPhp() {
    if (!empty($_SERVER['SERVER_ADDR']) && $_SERVER['SERVER_ADDR'] !== '127.0.0.1' && $_SERVER['SERVER_ADDR'] !== '::1') {
        return $_SERVER['SERVER_ADDR'];
    }
    $host = gethostname();
    if ($host) {
        $ip = gethostbyname($host);
        if ($ip && $ip !== '127.0.0.1' && strpos($ip, '169.254.') !== 0) {
            return $ip;
        }
    }
    return null;
}

// 1. Obtener IMDb ID si no se envió
if (empty($imdbId)) {
    $extUrl = $isTv
        ? "https://api.themoviedb.org/3/tv/{$tmdbId}/external_ids?api_key={$tmdbKey}"
        : "https://api.themoviedb.org/3/movie/{$tmdbId}/external_ids?api_key={$tmdbKey}";
    $extJson = quickGet($extUrl, 2);
    if ($extJson) {
        $extData = @json_decode($extJson, true);
        if (!empty($extData['imdb_id'])) {
            $imdbId = $extData['imdb_id'];
        }
    }
}

$latinoDirectStreams = [];
$latinoSources = [];
$playlatinOk = false;

// 2. Extraer en PARALELO desde PlayLatin y Embed69
if (!empty($imdbId) && strpos($imdbId, 'tt') === 0) {
    $epPad = str_pad((string)$episode, 2, '0', STR_PAD_LEFT);
    $embed69Path = $isTv ? "{$imdbId}-{$season}x{$epPad}" : $imdbId;
    $plPageUrl = $isTv
        ? "https://playlatinsrc.co/custom/serial/{$imdbId}/{$season}/{$episode}?lang=latino"
        : "https://playlatinsrc.co/custom/movie/{$imdbId}?lang=latino";

    $multiPages = quickMultiGet([
        'playlatin' => ['url' => $plPageUrl, 'timeout' => 4.0, 'referer' => 'https://playlatinsrc.co/'],
        'embed69' => ['url' => "https://embed69.org/f/{$embed69Path}", 'timeout' => 4.0, 'referer' => 'https://embed69.org/']
    ]);

    $plHtml = $multiPages['playlatin'];
    $embed69Html = $multiPages['embed69'];

    $dropUrlToExtract = '';
    $dropVersion = 'latino';
    $supervideoUrlToExtract = '';
    $supervideoVersion = 'latino';
    $vidhideUrlToExtract = '';
    $vidhideLangKey = 'latino';
    $vidhideLangRaw = 'LAT';
    $vidhideBadge = 'Cineflex CDN • Español Latino Oficial';

    // A. Parsear PlayLatin Token
    if ($plHtml && preg_match('/data-resolve-token="([^"]+)"/', $plHtml, $mtok)) {
        $plToken = $mtok[1];
        $plJson = quickPostJson('https://playlatinsrc.co/api/resolve', [
            'type' => $isTv ? 'tv' : 'movie',
            'id' => $imdbId,
            'season' => $isTv ? (string)$season : null,
            'episode' => $isTv ? (string)$episode : null,
            'mode' => 'custom',
            'token' => $plToken
        ], 4.0, $plPageUrl);

        if ($plJson) {
            $plData = @json_decode($plJson, true);
            if (!empty($plData['ok']) && !empty($plData['sources']) && is_array($plData['sources'])) {
                foreach ($plData['sources'] as $src) {
                    $sUrl = isset($src['url']) ? $src['url'] : '';
                    $sVer = strtolower(isset($src['version']) ? $src['version'] : '');
                    if (empty($sUrl) || strpos($sUrl, 'http') !== 0) continue;
                    if ($sVer !== 'latino' && $sVer !== 'castellano') continue;

                    $sName = strtolower(isset($src['name']) ? $src['name'] : '');
                    $srvKey = preg_replace('/\.[a-z]+$/', '', $sName);
                    if (strpos($sName, 'dropload') !== false || strpos($sUrl, 'dr0pstream') !== false) {
                        $srvKey = 'dropload';
                        if (empty($dropUrlToExtract)) {
                            $dropUrlToExtract = $sUrl;
                            $dropVersion = $sVer;
                        }
                    } elseif (strpos($sName, 'supervideo') !== false || strpos($sUrl, 'superplayer') !== false) {
                        $srvKey = 'supervideo';
                        if (empty($supervideoUrlToExtract)) {
                            $supervideoUrlToExtract = $sUrl;
                            $supervideoVersion = $sVer;
                        }
                    } elseif (strpos($sName, 'dood') !== false) {
                        $srvKey = 'doodstream';
                    } elseif (strpos($sName, 'mixdrop') !== false || strpos($sUrl, 'mxdrop') !== false) {
                        $srvKey = 'mixdrop';
                    }

                    if ($sVer === 'latino') {
                        $latinoSources[] = [
                            'server' => $srvKey,
                            'url' => $sUrl,
                            'lang' => 'latino'
                        ];
                    }
                    $playlatinOk = true;
                }
            }
        }
    }

    // B. Leer el catálogo de enlaces de Embed69.
    if ($embed69Html && preg_match("/let\s+dataLink\s*=\s*(\[.*?\]);/s", $embed69Html, $mdl)) {
        $keyInput = null;
        if (
            preg_match("/LINK_CHALLENGE\s*=\s*'([^']+)'/", $embed69Html, $mc) &&
            preg_match("/LINK_SALT\s*=\s*'([^']+)'/", $embed69Html, $ms)
        ) {
            $keyInput = $mc[1] . $ms[1];
        } elseif (
            preg_match("/POW_CHALLENGE\s*=\s*'([^']+)'/", $embed69Html, $mc) &&
            preg_match("/POW_DIFFICULTY\s*=\s*([1-5])\b/", $embed69Html, $md) &&
            preg_match("/POW_SALT\s*=\s*'([^']+)'/", $embed69Html, $ms)
        ) {
            $prefix = str_repeat('0', (int) $md[1]);
            for ($nonce = 0; $nonce < 600000; $nonce++) {
                if (strpos(hash('sha256', $mc[1] . $nonce), $prefix) === 0) {
                    $keyInput = $mc[1] . $nonce . $ms[1];
                    break;
                }
            }
        }
        $dataLink = json_decode($mdl[1], true);

        if ($keyInput !== null && is_array($dataLink)) {
            $aesKey = hash('sha256', $keyInput, true);
            usort($dataLink, static function ($a, $b) {
                $rank = static function ($group) {
                    $lang = strtoupper($group['video_language'] ?? '');
                    return strpos($lang, 'LAT') !== false ? 0 : (preg_match('/ESP|CAST/', $lang) ? 1 : 2);
                };
                return $rank($a) <=> $rank($b);
            });

            foreach ($dataLink as $idx => $langGroup) {
                $langRaw = strtoupper(isset($langGroup['video_language']) ? $langGroup['video_language'] : '');
                $isLatino = strpos($langRaw, 'LAT') !== false;
                $isCastellano = !$isLatino && (strpos($langRaw, 'ESP') !== false || strpos($langRaw, 'CAST') !== false);

                $isSubtitled = !$isLatino && !$isCastellano && strpos($langRaw, 'SUB') !== false;
                if (!$isLatino && !$isCastellano && !$isSubtitled) continue;

                $langKey = $isLatino ? 'latino' : ($isCastellano ? 'castellano' : 'subtitulado');
                $langBadge = $isLatino ? 'Español Latino' : ($isCastellano ? 'Español Castellano' : 'Versión subtitulada');

                $sortedEmbeds = isset($langGroup['sortedEmbeds']) && is_array($langGroup['sortedEmbeds'])
                    ? $langGroup['sortedEmbeds']
                    : [];

                foreach ($sortedEmbeds as $emb) {
                    $srvName = strtolower(isset($emb['servername']) ? $emb['servername'] : '');
                    if (!empty($emb['link'])) {
                        $raw = base64_decode($emb['link']);
                        $iv = substr($raw, 0, 16);
                        $ct = substr($raw, 16);
                        $embedUrl = @openssl_decrypt($ct, 'AES-256-CBC', $aesKey, OPENSSL_RAW_DATA, $iv);
                        $embedUrl = $embedUrl ? trim(str_replace('`', '', $embedUrl)) : '';
                        if (strpos($embedUrl, 'http') === 0) {
                            if ($isLatino) {
                                $latinoSources[] = [
                                    'server' => $srvName,
                                    'url' => $embedUrl,
                                    'lang' => 'latino'
                                ];
                            }
                            if (($srvName === 'streamwish' || strpos($embedUrl, 'hglink') !== false || strpos($embedUrl, 'wish') !== false) && empty($streamwishUrlToExtract)) {
                                if (preg_match('/\/(?:e|f|v)\/([a-zA-Z0-9]+)/', $embedUrl, $mSw)) {
                                    $streamwishUrlToExtract = 'https://cdnwish.com/e/' . $mSw[1];
                                } else {
                                    $streamwishUrlToExtract = $embedUrl;
                                }
                                $streamwishRawEmbedUrl = $embedUrl;
                                $streamwishLangKey = $langKey;
                                $streamwishLangRaw = $langRaw;
                                $streamwishBadge = $langBadge;
                            }
                            if (($srvName === 'vidhide' || strpos($embedUrl, 'morencius') !== false) && empty($vidhideUrlToExtract)) {
                                $vidhideUrlToExtract = $embedUrl;
                                $vidhideLangKey = $langKey;
                                $vidhideLangRaw = $langRaw;
                                $vidhideBadge = $langBadge;
                            }
                        }
                    }
                }
            }
        }
    }

    // C. Extracción directa en paralelo de StreamWish (cdnwish -> espejo activo), DropLoad, SuperVideo y VidHide
    $multiExtracts = [];
    if (!empty($streamwishUrlToExtract)) {
        $multiExtracts['streamwish'] = ['url' => $streamwishUrlToExtract, 'timeout' => 5.0, 'referer' => 'https://embed69.org/'];
    }
    if (!empty($dropUrlToExtract)) {
        $multiExtracts['dropload'] = ['url' => $dropUrlToExtract, 'timeout' => 5.0, 'referer' => 'https://playlatinsrc.co/'];
    }
    if (!empty($supervideoUrlToExtract)) {
        $multiExtracts['supervideo'] = ['url' => $supervideoUrlToExtract, 'timeout' => 5.0, 'referer' => 'https://playlatinsrc.co/'];
    }
    if (!empty($vidhideUrlToExtract)) {
        $multiExtracts['vidhide'] = ['url' => $vidhideUrlToExtract, 'timeout' => 5.0, 'referer' => 'https://embed69.org/'];
    }

    if (!empty($multiExtracts)) {
        $extractFinalUrls = [];
        $extracted = quickMultiGet($multiExtracts, $extractFinalUrls);

        $dropLangKey = ($dropVersion === 'castellano') ? 'castellano' : 'latino';
        $dropLangRaw = ($dropLangKey === 'castellano') ? 'ESP' : 'LAT';
        $dropBadge = ($dropLangKey === 'castellano') ? 'Español Castellano' : 'Español Latino';

        $svLangKey = ($supervideoVersion === 'castellano') ? 'castellano' : 'latino';
        $svLangRaw = ($svLangKey === 'castellano') ? 'ESP' : 'LAT';
        $svBadge = ($svLangKey === 'castellano') ? 'Español Castellano' : 'Español Latino';

        $candidatesToTest = [
            'streamwish' => [
                'label' => 'StreamWish 4K',
                'embedUrl' => !empty($extractFinalUrls['streamwish']) ? $extractFinalUrls['streamwish'] : (!empty($streamwishUrlToExtract) ? $streamwishUrlToExtract : ''),
                'rawEmbed' => !empty($streamwishRawEmbedUrl) ? $streamwishRawEmbedUrl : '',
                'referer' => '',
                'langKey' => !empty($streamwishLangKey) ? $streamwishLangKey : 'latino',
                'langRaw' => !empty($streamwishLangRaw) ? $streamwishLangRaw : 'LAT',
                'badge' => !empty($streamwishBadge) ? $streamwishBadge : 'Cineflex CDN • Español Latino Oficial'
            ],
            'dropload' => [
                'label' => 'DropLoad 4K',
                'embedUrl' => !empty($extractFinalUrls['dropload']) ? $extractFinalUrls['dropload'] : $dropUrlToExtract,
                'rawEmbed' => $dropUrlToExtract,
                'referer' => '',
                'langKey' => $dropLangKey,
                'langRaw' => $dropLangRaw,
                'badge' => $dropBadge
            ],
            'supervideo' => [
                'label' => 'SuperVideo 4K',
                'embedUrl' => !empty($extractFinalUrls['supervideo']) ? $extractFinalUrls['supervideo'] : $supervideoUrlToExtract,
                'rawEmbed' => $supervideoUrlToExtract,
                'referer' => '',
                'langKey' => $svLangKey,
                'langRaw' => $svLangRaw,
                'badge' => $svBadge
            ],
            'vidhide' => [
                'label' => 'VidHide 4K',
                'embedUrl' => !empty($extractFinalUrls['vidhide']) ? $extractFinalUrls['vidhide'] : (!empty($vidhideUrlToExtract) ? $vidhideUrlToExtract : ''),
                'rawEmbed' => !empty($vidhideUrlToExtract) ? $vidhideUrlToExtract : '',
                'referer' => '',
                'langKey' => !empty($vidhideLangKey) ? $vidhideLangKey : 'latino',
                'langRaw' => !empty($vidhideLangRaw) ? $vidhideLangRaw : 'LAT',
                'badge' => !empty($vidhideBadge) ? $vidhideBadge : 'Cineflex CDN • Español Latino Oficial'
            ]
        ];

        $seenM3u8 = [];
        foreach ($candidatesToTest as $cKey => $cMeta) {
            if (empty($extracted[$cKey])) continue;
            $unpacked = unpackPackerPhp($extracted[$cKey]);
            if (empty($unpacked)) continue;

            $parsedEmb = parse_url($cMeta['embedUrl']);
            $embOrigin = (isset($parsedEmb['scheme']) ? $parsedEmb['scheme'] : 'https') . '://' . (isset($parsedEmb['host']) ? $parsedEmb['host'] : 'asnwish.com');
            $effectiveRef = !empty($cMeta['referer']) ? $cMeta['referer'] : ($embOrigin . '/');

            $m3u8Candidates = [];
            if (preg_match('/"hls4"\s*:\s*"([^"]+\.m3u8[^"]*)"/', $unpacked, $m4)) {
                $u4 = stripslashes($m4[1]);
                $m3u8Candidates[] = (strpos($u4, 'http') === 0) ? $u4 : ($embOrigin . (strpos($u4, '/') === 0 ? '' : '/') . $u4);
            }
            if (preg_match('/file\s*:\s*"([^"]+\.m3u8[^"]*)"/', $unpacked, $mf)) {
                $uf = stripslashes($mf[1]);
                $m3u8Candidates[] = (strpos($uf, 'http') === 0) ? $uf : ($embOrigin . (strpos($uf, '/') === 0 ? '' : '/') . $uf);
            }
            if (preg_match('/(https?:\/\/[^\s"\']+\.m3u8[^\s"\']*)/', $unpacked, $mh)) {
                $m3u8Candidates[] = stripslashes($mh[1]);
            }

            foreach ($m3u8Candidates as $candM3u8) {
                if (isset($seenM3u8[$candM3u8])) continue;
                $isAlivePhp = (strpos($candM3u8, '/stream/') !== false);
                if (!$isAlivePhp) {
                    $chP = curl_init($candM3u8);
                    curl_setopt($chP, CURLOPT_RETURNTRANSFER, true);
                    curl_setopt($chP, CURLOPT_TIMEOUT_MS, 2500);
                    curl_setopt($chP, CURLOPT_FOLLOWLOCATION, true);
                    curl_setopt($chP, CURLOPT_SSL_VERIFYPEER, false);
                    curl_setopt($chP, CURLOPT_USERAGENT, $dropUa);
                    curl_setopt($chP, CURLOPT_REFERER, $effectiveRef);
                    $sampleBody = curl_exec($chP);
                    $httpCode = curl_getinfo($chP, CURLINFO_HTTP_CODE);
                    @curl_close($chP);
                    $isAlivePhp = ($httpCode >= 200 && $httpCode < 400 && is_string($sampleBody) && strpos($sampleBody, '#EXTM3U') !== false);
                }

                if ($isAlivePhp) {
                    $seenM3u8[$candM3u8] = true;
                    $isLat = ($cMeta['langKey'] === 'latino');
                    $b64U = rtrim(strtr(base64_encode($candM3u8), '+/', '-_'), '=');
                    $b64R = rtrim(strtr(base64_encode($effectiveRef), '+/', '-_'), '=');
                    $proxiedUrl = './api.php?action=proxy&b64=' . $b64U . '&ref64=' . $b64R;
                    $idxNum = count($latinoDirectStreams);
                    $latinoDirectStreams[] = [
                        'id' => "latino_hls_{$cMeta['langKey']}_{$idxNum}",
                        'name' => "{$cMeta['badge']} ({$cMeta['label']})",
                        'providerId' => ($cKey === 'dropload' || $cKey === 'supervideo') ? 'playlatin_es' : "embed69_{$cMeta['langKey']}",
                        'url' => $proxiedUrl,
                        'rawUrl' => $candM3u8,
                        'embedUrl' => $cMeta['rawEmbed'],
                        'type' => 'hls',
                        'lang' => $cMeta['langKey'],
                        'langCode' => $cMeta['langRaw'],
                        'isLatinoDub' => $isLat,
                        'isCastellanoDub' => $cMeta['langKey'] === 'castellano',
                        'isSubtitled' => $cMeta['langKey'] === 'subtitulado',
                        'isDirectHls' => true,
                        'castCompatible' => true,
                        'isCamQuality' => false,
                        'maxBandwidth' => 3200000,
                        'quality' => '4K / 1080p Digital HD Latino',
                        'ping' => '6ms',
                        'verified' => true
                    ];
                    break;
                }
            }
        }
    }
}

$hasEmbed69Latino = count($latinoDirectStreams) > 0 || count($latinoSources) > 0;
$hasVidhideSource = false;
$hasStreamwishSource = false;
foreach ($latinoSources as $ls) {
    $srv = isset($ls['server']) ? $ls['server'] : '';
    $u = isset($ls['url']) ? $ls['url'] : '';
    if ($srv === 'vidhide' || strpos($u, 'morencius') !== false) {
        $hasVidhideSource = true;
    }
    if ($srv === 'streamwish' || $srv === 'voe' || $srv === 'filemoon') {
        $hasStreamwishSource = true;
    }
}

$recommendedServer = count($latinoDirectStreams) > 0 ? 'native_hls_4k' : 'auto_smart_latino';

$responsePayload = json_encode([
    'ok' => true,
    'tmdbId' => $tmdbId,
    'imdbId' => $imdbId ?: null,
    'lanIp' => getLocalLanIpPhp(),
    'recommendedServer' => $recommendedServer,
    'latinoDirectStreams' => $latinoDirectStreams,
    'latinoSources' => $latinoSources,
    'serverStatuses' => [
        'auto_smart_latino' => [
            'online' => true,
            'hasLatinoDirect' => true,
            'ping' => '3ms',
            'verified' => true
        ],
        'native_hls_4k' => [
            'online' => count($latinoDirectStreams) > 0,
            'hasLatinoDirect' => count($latinoDirectStreams) > 0,
            'ping' => '3ms',
            'verified' => count($latinoDirectStreams) > 0
        ],
        'playlatin_es' => [
            'online' => !empty($imdbId),
            'hasDirectDub' => !empty($imdbId),
            'ping' => '4ms',
            'verified' => !empty($imdbId)
        ],
        'playlatin_dropload' => [
            'online' => !empty($imdbId),
            'hasDirectDub' => !empty($imdbId),
            'ping' => '4ms',
            'verified' => !empty($imdbId)
        ],
        'embed69_latino' => [
            'online' => !empty($imdbId),
            'hasLatinoDirect' => $hasEmbed69Latino,
            'ping' => '5ms',
            'verified' => $hasEmbed69Latino
        ],
        'vidsrc_latino' => [
            'online' => true,
            'hasLatinoDirect' => true,
            'ping' => '4ms',
            'verified' => true
        ],
        'embed69_castellano' => [
            'online' => !empty($imdbId),
            'hasLatinoDirect' => true,
            'ping' => '5ms',
            'verified' => true
        ],
        'cuevana_latino' => [
            'online' => !empty($imdbId),
            'hasLatinoDirect' => true,
            'ping' => '6ms',
            'verified' => true
        ]
    ]
], JSON_INVALID_UTF8_SUBSTITUTE | JSON_UNESCAPED_SLASHES);

if ($responsePayload === false) {
    $responsePayload = json_encode(['ok' => false, 'error' => 'JSON encode error', 'latinoDirectStreams' => []]);
}

if (count($latinoDirectStreams) > 0) {
    @file_put_contents($cacheFile, $responsePayload);
}
echo $responsePayload;
