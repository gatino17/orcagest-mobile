param(
    [string]$Nombre = '',
    [string]$Arquitecturas = 'arm64-v8a,armeabi-v7a',
    [string]$Credenciales = ''
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$config = (Get-Content -LiteralPath (Join-Path $root 'app.json') -Raw | ConvertFrom-Json).expo
$release = [int]$config.extra.apkRelease
$versionCode = [int]$config.android.versionCode
if ($release -lt 1 -or $versionCode -lt 1) { throw 'Configura extra.apkRelease y android.versionCode en app.json.' }
if (-not $Nombre) { $Nombre = 'OrcaGest-v{0:D3}.apk' -f $release }
if (-not $Credenciales) { $Credenciales = Join-Path $root 'credentials.json' }
if (-not (Test-Path -LiteralPath $Credenciales)) {
    throw 'Descarga primero las credenciales existentes de Expo a credentials.json. No generes una clave nueva.'
}
$Credenciales = (Get-Item -LiteralPath $Credenciales).FullName
if ([IO.Path]::GetFileName($Nombre) -ne $Nombre -or -not $Nombre.EndsWith('.apk')) {
    throw 'Indica un nombre de archivo APK, sin directorios.'
}
if (-not $env:JAVA_HOME) { $env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr' }
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
if (-not (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin\java.exe'))) { throw 'No se encontro el JDK. Configura JAVA_HOME.' }
if (-not (Test-Path -LiteralPath $env:ANDROID_HOME)) { throw 'No se encontro el SDK. Configura ANDROID_HOME.' }
$dist = Join-Path $root 'dist'
$dest = Join-Path $dist $Nombre
if (Test-Path -LiteralPath $dest) {
    throw 'Ese APK ya existe. Incrementa extra.apkRelease y android.versionCode en app.json para la siguiente entrega.'
}
$anterior = Get-ChildItem -LiteralPath $dist -Filter '*.apk' -ErrorAction SilentlyContinue |
    Where-Object { -not $_.Name.StartsWith('.') } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
$aapt = Join-Path $env:ANDROID_HOME 'build-tools\36.0.0\aapt.exe'
if (-not (Test-Path -LiteralPath $aapt)) { throw 'No se encontro aapt de Android Build Tools 36.0.0.' }
if ($anterior) {
    $badging = & $aapt dump badging $anterior.FullName
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo comprobar la version del APK anterior.' }
    $package = @($badging | Select-String "^package: name='([^']+)' versionCode='(\d+)'")[0]
    if (-not $package -or $package.Matches[0].Groups[1].Value -ne $config.android.package) {
        throw 'El identificador del APK anterior no coincide con app.json.'
    }
    if ($versionCode -le [int]$package.Matches[0].Groups[2].Value) {
        throw 'android.versionCode debe ser mayor que el del APK anterior.'
    }
}
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:NODE_ENV = 'production'
$env:CMAKE_BUILD_PARALLEL_LEVEL = '2'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
$env:ORCAGEST_CXX_DIR = Join-Path ([IO.Path]::GetTempPath()) 'og-cxx'
New-Item -ItemType Directory -Path $env:ORCAGEST_CXX_DIR -Force | Out-Null
$drive = @('R:', 'S:', 'T:', 'U:', 'V:', 'W:', 'X:', 'Y:', 'Z:') | Where-Object {
    ($_.Substring(0, 2) + '\') -notin [IO.Directory]::GetLogicalDrives()
} | Select-Object -First 1
if (-not $drive) { throw 'No hay una letra de unidad libre para las rutas temporales nativas.' }
& subst.exe $drive $env:ORCAGEST_CXX_DIR
if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear el alias temporal para CMake.' }
$env:ORCAGEST_APP_CXX_DIR = $drive + '\app'
$init = Join-Path $env:ORCAGEST_CXX_DIR 'short-paths.gradle'

# Mantiene los archivos nativos fuera de las rutas largas de node_modules en Windows.
@'
gradle.beforeProject { p ->
    ['com.android.library', 'com.android.application'].each { plugin ->
        p.pluginManager.withPlugin(plugin) {
            def aliases = ['expo-modules-core': 'ec', 'react-native-reanimated': 'ra', 'react-native-worklets': 'rw', 'app': 'app']
            def name = aliases[p.name] ?: p.name.replaceAll('[^A-Za-z0-9_]', '_')
            p.android.externalNativeBuild.cmake.buildStagingDirectory = p.name == 'app' ? new File(System.getenv('ORCAGEST_APP_CXX_DIR')) : new File(System.getenv('ORCAGEST_CXX_DIR'), name)
            p.android.defaultConfig.externalNativeBuild.cmake.arguments.add(p.name == 'app' ? '-DCMAKE_OBJECT_PATH_MAX=250' : '-DCMAKE_OBJECT_PATH_MAX=200')
            if (p.name == 'app') {
                p.androidComponents.finalizeDsl { androidDsl ->
                    androidDsl.defaultConfig.versionCode = Integer.parseInt(p.findProperty('orcagestVersionCode').toString())
                    androidDsl.defaultConfig.versionName = p.findProperty('orcagestVersionName').toString()
                }
            }
        }
    }
}
'@ | Set-Content -LiteralPath $init -Encoding ASCII

Push-Location (Join-Path $root 'android')
try {
    & .\gradlew.bat :app:assembleRelease --no-daemon --no-parallel --max-workers=1 --console=plain --init-script $init "-PreactNativeArchitectures=$Arquitecturas" "-PorcagestVersionCode=$versionCode" "-PorcagestVersionName=$($config.version)"
    if ($LASTEXITCODE -ne 0) { throw "La compilacion fallo con codigo $LASTEXITCODE." }
} finally {
    Pop-Location
    & subst.exe $drive /D | Out-Null
}

$source = Join-Path $root 'android\app\build\outputs\apk\release\app-release.apk'
if (-not (Test-Path -LiteralPath $source)) { throw 'Gradle no genero el APK esperado.' }
New-Item -ItemType Directory -Path $dist -Force | Out-Null
$temporal = Join-Path $dist ('.pending-' + [guid]::NewGuid().ToString('N') + '.apk')
try {
    Copy-Item -LiteralPath $source -Destination $temporal
    $firma = @{ Apk = $temporal; Credenciales = $Credenciales }
    if ($anterior) { $firma.ApkAnterior = $anterior.FullName }
    & (Join-Path $PSScriptRoot 'sign-apk.ps1') @firma
    $badging = & $aapt dump badging $temporal
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo comprobar la version del APK generado.' }
    $package = @($badging | Select-String "^package: name='([^']+)' versionCode='(\d+)'")[0]
    if (-not $package -or $package.Matches[0].Groups[1].Value -ne $config.android.package -or [int]$package.Matches[0].Groups[2].Value -ne $versionCode) {
        throw 'El APK generado no tiene el identificador o versionCode esperado.'
    }
    Move-Item -LiteralPath $temporal -Destination $dest
} finally {
    if (Test-Path -LiteralPath $temporal) { Remove-Item -LiteralPath $temporal -Force }
}
Get-Item -LiteralPath $dest | Select-Object FullName, Length, LastWriteTime
Get-FileHash -LiteralPath $dest -Algorithm SHA256
