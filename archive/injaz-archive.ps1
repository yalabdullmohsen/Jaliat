# أرشفة صوت الخطب على جهاز الوزارة (إنجاز، v732). يعمل بحساب المستخدم نفسه بلا صلاحيات مدير، ولا يحذف أي ملف.
# التثبيت مرة واحدة: زر الفأرة الأيمن على الملف ثم "Run with PowerShell". بعدها يعمل وحده كلما اشتغل الجهاز.
# لا يتجاوز سياسة الجهاز: إن منعت الوزارة تشغيل البرامج النصية توقف وأخبر المستخدم.
param([switch]$Run, [switch]$Once, [string]$Folder = '', [switch]$Quiet)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$Ver = 1; $Url = '__URL__'; $Code = '__CODE__'
$App = Join-Path $env:LOCALAPPDATA 'InjazArchive'; $Cfg = Join-Path $App 'config.json'; $KeyFile = Join-Path $App 'key.txt'; $Me = Join-Path $App 'archive.ps1'; $LogFile = Join-Path $App 'log.txt'; $Part = Join-Path $App 'part'
$Task = 'Injaz Audio Archive'; $Title = 'أرشيف صوت الخطب'; $Top = 'تسجيلات الخطب'

function Say([string]$m, [string]$icon = 'Information') {
  if ($Quiet) { Write-Output $m; return }
  Add-Type -AssemblyName System.Windows.Forms
  [void][Windows.Forms.MessageBox]::Show($m, $Title, 'OK', $icon, 'Button1', [Windows.Forms.MessageBoxOptions]'RightAlign, RtlReading')
}
function Log([string]$m) {
  try { if ((Test-Path -LiteralPath $LogFile) -and (Get-Item -LiteralPath $LogFile).Length -gt 500KB) { $t = Get-Content -LiteralPath $LogFile -Tail 500 -Encoding UTF8; Set-Content -LiteralPath $LogFile -Value $t -Encoding UTF8 }
    Add-Content -LiteralPath $LogFile -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $m) -Encoding UTF8 } catch { }
}
function Hash([string]$p) { (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
# بصمة الأصل كما سجلها التخزين (MD5). قد تمنعها سياسة الجهاز فيكفي تحقق الخادم
function Md5([string]$p) { try { (Get-FileHash -LiteralPath $p -Algorithm MD5).Hash.ToLower() } catch { '' } }
function Is-Full($e) { $x = $e.Exception; while ($x) { if (($x.HResult -band 0xFFFF) -in 112, 39) { return $true }; $x = $x.InnerException }; $false }
function New-Req([string]$u, [string]$method) {
  $r = [Net.HttpWebRequest][Net.WebRequest]::Create($u); $r.Method = $method; $r.Timeout = 60000; $r.ReadWriteTimeout = 60000; $r.UserAgent = 'InjazArchive/' + $Ver
  if ($r.Proxy) { $r.Proxy.Credentials = [Net.CredentialCache]::DefaultNetworkCredentials }
  $r
}
# نداء الخادم: JSON بترميز UTF-8 في الاتجاهين. والرفض لا يُصدَّق إلا بنص خادمنا، فصفحة حجب من الشبكة لا توقف البرنامج
function Api([hashtable]$b, [string]$key) {
  $r = New-Req $Url 'POST'; $r.ContentType = 'application/json; charset=utf-8'; $r.Headers['x-device-key'] = $key
  $d = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json $b -Compress)); $r.ContentLength = $d.Length
  try { $s = $r.GetRequestStream(); $s.Write($d, 0, $d.Length); $s.Close(); $w = $r.GetResponse() }
  catch [Net.WebException] { $x = $_.Exception.Response; if ($x) { $c = [int]$x.StatusCode; $e = ''; try { $e = (New-Object IO.StreamReader($x.GetResponseStream())).ReadToEnd() } catch { }; $x.Close(); if ($c -eq 403 -and $e -match '"error":"(revoked|code)"') { throw 'REVOKED' }; throw "HTTP $c" }; throw 'NET' }
  $sr = New-Object IO.StreamReader($w.GetResponseStream(), [Text.Encoding]::UTF8); try { ConvertFrom-Json $sr.ReadToEnd() } finally { $sr.Close(); $w.Close() }
}
# التنزيل يكمل من حيث انقطع: الجزء النازل يبقى باسم الملف وبصمته حتى يكتمل
function Get-Audio($it, [string]$key) {
  if (-not (Test-Path -LiteralPath $Part)) { [void](New-Item -ItemType Directory -Path $Part -Force) }
  $f = Join-Path $Part (($it.path -replace '[^a-z0-9]', '') + '_' + ($it.etag -replace '[^A-Za-z0-9]', '')); $have = 0
  # إغلاق الجهاز فجأة قد يترك آخر الملف تالفًا: يُعاد آخر ميغابايت
  if (Test-Path -LiteralPath $f) { $n = (Get-Item -LiteralPath $f).Length; $have = [Math]::Max(0, [Math]::Min($n, $it.size) - 1MB); $o = [IO.File]::OpenWrite($f); try { $o.SetLength($have) } finally { $o.Close() } }
  if ($have -lt $it.size) {
    $r = New-Req (Api @{ do = 'url'; path = $it.path } $key).url 'GET'; if ($have -gt 0) { $r.AddRange([long]$have) }
    try { $w = $r.GetResponse() } catch { throw 'NET' }
    $mode = if ($have -gt 0 -and [int]$w.StatusCode -eq 206) { [IO.FileMode]::Append } else { [IO.FileMode]::Create }
    $o = New-Object IO.FileStream($f, $mode, [IO.FileAccess]::Write); $i = $w.GetResponseStream()
    try { $i.CopyTo($o); $o.Flush($true) } catch { if (Is-Full $_) { throw 'FULL' }; throw 'NET' } finally { try { $o.Close() } catch { }; $w.Close() }
  }
  if ((Get-Item -LiteralPath $f).Length -ne $it.size) { throw 'NET' }
  if ($it.etag -match '^[0-9a-f]{32}$') { $m = Md5 $f; if ($m -and $m -ne $it.etag) { Remove-Item -LiteralPath $f -Force; throw 'نزل التسجيل تالفًا ويُعاد' } }
  $f
}
function Send-File([string]$file, [string]$u) {
  $ty = @{ m4a = 'audio/mp4'; webm = 'audio/webm'; ogg = 'audio/ogg'; aac = 'audio/aac'; mp3 = 'audio/mpeg'; wav = 'audio/wav' }[[IO.Path]::GetExtension($file).TrimStart('.').ToLower()]
  $r = New-Req $u 'PUT'; $r.ContentType = $ty; $r.Headers['x-upsert'] = 'true';
  $i = [IO.File]::OpenRead($file); $r.ContentLength = $i.Length
  try { $o = $r.GetRequestStream(); $i.CopyTo($o); $o.Close(); $r.GetResponse().Close() } catch { throw 'NET' } finally { $i.Close() }
}
# المسار من الخادم، ولا يُقبل ما يخرج عن مجلد الأرشيف
function Local([string]$root, [string]$file) {
  $p = [IO.Path]::GetFullPath((Join-Path $root ($file -replace '/', '\'))); if (-not $p.StartsWith($root.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'PATH' }; $p
}
# الكتابة فوق الملف نفسه لا حذفه: الحذف ممنوع على المجلد كله
function Put-File([string]$from, [string]$to) {
  $d = [IO.Path]::GetDirectoryName($to); if (-not (Test-Path -LiteralPath $d)) { [void][IO.Directory]::CreateDirectory($d) }
  if (Test-Path -LiteralPath $to) { [IO.File]::SetAttributes($to, 'Normal') }
  $i = [IO.File]::OpenRead($from); try { $o = New-Object IO.FileStream($to, [IO.FileMode]::Create, [IO.FileAccess]::Write); try { $i.CopyTo($o); $o.Flush($true) } finally { $o.Close() } } finally { $i.Close() }
}
function Cycle([string]$root, [string]$key) {
  if (-not (Test-Path -LiteralPath $root)) { [void](Api @{ do = 'bad' } $key); [void](Api @{ do = 'beat'; ok = $false; ver = $Ver; err = 'مجلد الأرشيف غير موجود على الجهاز' } $key); throw 'ROOT' }
  $L = Api @{ do = 'list' } $key; if ($L.pause) { return }
  $bad = 0; $why = ''; $left = 0; $lost = 0; $free = -1; $script:Turn++
  try { $free = [int][Math]::Floor((New-Object IO.DriveInfo ([IO.Path]::GetPathRoot($root))).AvailableFreeSpace / 1GB) } catch { }
  foreach ($it in @($L.items)) {
    # ملف تكرر فشله يُحاوَل كل ساعتين ولا يعطل غيره
    if ($script:Fail[$it.path] -ge 3 -and $script:Turn % 8) { $bad++; $left++; $why = 'تسجيل تكرر تعذّر حفظه'; continue }
    try {
      $to = Local $root $it.file; $h = ''
      $there = (Test-Path -LiteralPath $to) -and (Get-Item -LiteralPath $to).Length -eq $it.size
      if ($it.saved -and $there -and -not $it.check) { $h = $it.sha256 } elseif ($it.saved -and $there) { $h = Hash $to }
      if (-not $it.saved -or $h -ne $it.sha256) {
        if ($it.saved) { [void](Api @{ do = 'bad'; path = $it.path } $key); $it.proved = $false }
        $f = Get-Audio $it $key; $h = Hash $f
        if ($it.saved -and $h -ne $it.sha256) { Remove-Item -LiteralPath $f -Force; throw 'الأصل لا يطابق بصمته المسجلة' }
        if (-not $there -or (Hash $to) -ne $h) { Put-File $f $to }
        if ((Hash $to) -ne $h) { throw 'الملف المكتوب لا يطابق ما نزل' }
        [IO.File]::SetAttributes($to, 'ReadOnly'); Remove-Item -LiteralPath $f -Force; $it.check = $true
      }
      if (-not $it.saved -or $it.check) { if ((Api @{ do = 'saved'; path = $it.path; etag = $it.etag; size = $it.size; sha256 = $h } $key).n -ne 1) { throw 'تغيّر الأصل أثناء الحفظ' } }
      if (-not $it.proved) { Send-File $to (Api @{ do = 'slot'; path = $it.path } $key).url; $z = Api @{ do = 'prove'; path = $it.path } $key; if (-not $z.ok) { throw 'لم تنجح تجربة الاستعادة' } }
      $script:Fail.Remove($it.path)
    } catch { $m = [string]$_.Exception.Message; if ($m -eq 'REVOKED') { throw }; $bad++; $left++; $why = $m; Log ($it.path + ' ' + $m); if ($m -eq 'FULL' -or (Is-Full $_)) { $why = 'امتلأت مساحة الجهاز'; break }; if ($m -match '^(NET|HTTP)') { if ($bad -ge 5) { break } } else { $script:Fail[$it.path] = 1 + $script:Fail[$it.path] } }
  }
  # المحذوف من النظام نسخته الوحيدة هنا: يُتأكد من وجوده كل مرة، ومن بصمته كل أسبوع، والتالف يبقى مسجلًا في إنجاز
  $n = 0; foreach ($it in @($L.kept)) {
    try { $p = Local $root $it.file; if (-not (Test-Path -LiteralPath $p) -or (Get-Item -LiteralPath $p).Length -ne $it.size) { $lost++ } elseif ($it.check -and $n -lt 100) { $n++; [void](Api @{ do = 'kept'; path = $it.path; ok = ((Hash $p) -eq $it.sha256) } $key) } }
    catch { if ("$($_.Exception.Message)" -eq 'REVOKED') { throw }; if ("$($_.Exception.Message)" -notmatch '^(NET|HTTP)') { $lost++ } }
  }
  foreach ($it in @($L.want)) { try { $p = Local $root $it.file; if (-not (Test-Path -LiteralPath $p)) { [void](Api @{ do = 'nofile'; path = $it.path } $key); throw 'الملف غير موجود على الجهاز' }; Send-File $p (Api @{ do = 'slot'; path = $it.path } $key).url; $z = Api @{ do = 'restore'; path = $it.path } $key; if (-not $z.ok) { throw 'لم تكتمل الاستعادة' } } catch { $m = [string]$_.Exception.Message; if ($m -eq 'REVOKED') { throw }; $bad++; $why = $m; Log ($it.path + ' ' + $m) } }
  if ($why -match '^(NET|HTTP)') { $why = 'انقطع الاتصال، ويُستكمل وحده' }
  [void](Api @{ do = 'beat'; ok = ($bad -eq 0 -and $lost -eq 0); left = $left; lost = $lost; free = [Math]::Max(0, $free); ver = $Ver; err = $why } $key); Log "تم: $(@($L.items).Count) تسجيلًا، تعذّر $bad"
}
function Install {
  if ($ExecutionContext.SessionState.LanguageMode -ne 'FullLanguage') { Say 'سياسة هذا الجهاز لا تسمح بتشغيل البرنامج. راجع الدعم الفني في الوزارة، أو استعمل «الحفظ من المتصفح» في إنجاز.' 'Warning'; return }
  foreach ($s in 'MachinePolicy', 'UserPolicy', 'LocalMachine', 'CurrentUser') { if ("$(Get-ExecutionPolicy -Scope $s)" -in 'Restricted', 'AllSigned') { Say 'سياسة الوزارة تمنع البرامج النصية على هذا الجهاز، فلم يُثبَّت شيء. راجع الدعم الفني، أو استعمل «الحفظ من المتصفح» في إنجاز.' 'Warning'; return } }
  $root = ''; if (Test-Path -LiteralPath $Cfg) { $root = (Get-Content -LiteralPath $Cfg -Raw -Encoding UTF8 | ConvertFrom-Json).root; if (-not (Test-Path -LiteralPath $root)) { $root = '' } }
  if (-not $root) {
    $pick = $Folder
    if (-not $pick) { Add-Type -AssemblyName System.Windows.Forms; $d = New-Object Windows.Forms.FolderBrowserDialog; $d.Description = 'اختر مكان حفظ تسجيلات الخطب على هذا الجهاز (مرة واحدة فقط)'; $d.SelectedPath = $(if (Test-Path 'D:\') { 'D:\' } else { $env:USERPROFILE }); if ($d.ShowDialog() -ne 'OK') { return }; $pick = $d.SelectedPath }
    $full = [IO.Path]::GetFullPath($pick).TrimEnd('\') + '\'
    foreach ($c in $env:OneDrive, $env:OneDriveCommercial, $env:OneDriveConsumer) { if ($c -and $full.StartsWith([IO.Path]::GetFullPath($c).TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)) { Say 'هذا المجلد يُرفع إلى OneDrive. شغّل الملف من جديد واختر مجلدًا على الجهاز نفسه، مثل القرص D أو مجلد خارج المستندات وسطح المكتب.' 'Warning'; return } }
    if ($full -match '\\(Dropbox|Google Drive|My Drive|iCloudDrive)\\') { Say 'هذا المجلد يُرفع إلى خدمة سحابية. شغّل الملف من جديد واختر مجلدًا على الجهاز نفسه.' 'Warning'; return }
    $root = if ((Split-Path $full.TrimEnd('\') -Leaf) -eq $Top) { $full.TrimEnd('\') } else { Join-Path $full $Top }
  }
  if ($root.Length -gt 100) { Say 'مسار المجلد طويل ولا يتسع لأسماء الملفات. شغّل الملف من جديد واختر مجلدًا أقرب، مثل القرص D.' 'Warning'; return }
  # الكتابة والقراءة تُجرَّبان قبل ربط الجهاز، فلا يتوقف جهاز يعمل بسبب مجلد لا يصلح
  $note = Join-Path $root 'اقرأني.txt'; $txt = 'أرشيف صوت الخطب من إنجاز. لا تنقل الملفات ولا تغيّر أسماءها، فالبرنامج يتحقق منها كل يوم.'
  try { [void][IO.Directory]::CreateDirectory($App); [void][IO.Directory]::CreateDirectory($root); [IO.File]::WriteAllText($note, $txt, [Text.Encoding]::UTF8); if ([IO.File]::ReadAllText($note) -ne $txt) { throw 'x' } }
  catch { Say "لا يمكن الكتابة في هذا المجلد، فلم يُثبَّت شيء. اختر مجلدًا آخر.`n`n$root" 'Warning'; return }
  $b = New-Object byte[] 32; $g = [Security.Cryptography.RandomNumberGenerator]::Create(); $g.GetBytes($b); $key = -join ($b | ForEach-Object { $_.ToString('x2') })
  try { [void](Api @{ do = 'pair'; code = $Code; host = $env:COMPUTERNAME } $key) }
  catch { if ("$($_.Exception.Message)" -eq 'REVOKED') { Say 'انتهت صلاحية ملف الإعداد (ساعة واحدة، ويُستعمل مرة). نزّله من جديد من إنجاز.' 'Warning' } else { Say 'تعذّر الاتصال بالخادم. تأكد من الإنترنت ثم شغّل الملف مرة أخرى.' 'Warning' }; return }
  # المفتاح مشفّر بحساب ويندوز هذا، فلا يُفتح من حساب أو جهاز آخر
  ConvertTo-SecureString $key -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $KeyFile -Encoding ASCII
  Set-Content -LiteralPath $Cfg -Value (ConvertTo-Json @{ root = $root }) -Encoding UTF8
  Set-Content -LiteralPath $Me -Value ((Get-Content -LiteralPath $PSCommandPath -Raw -Encoding UTF8).Replace($Code, 'used')) -Encoding UTF8
  # القراءة لهذا المستخدم وإدارة الجهاز والنظام فقط، والحذف وإعادة التسمية ممنوعان حتى بالخطأ
  $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value; $acl = 'تم'
  & icacls.exe $root /inheritance:r /grant:r "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' /Q | Out-Null; if ($LASTEXITCODE) { $acl = '' }
  & icacls.exe $root /deny "*${sid}:(OI)(CI)(DE,DC)" /Q | Out-Null; if ($LASTEXITCODE) { $acl = '' }
  try {
    $a = New-ScheduledTaskAction -Execute (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe') -Argument "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File `"$Me`" -Run"
    $t = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5)
    $s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero)
    $u = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
    [void](Register-ScheduledTask -TaskName $Task -Action $a -Trigger $t -Settings $s -Principal $u -Description 'يحفظ تسجيلات الخطب من إنجاز على هذا الجهاز ويتحقق منها' -Force)
    if (-not $Quiet) { Start-ScheduledTask -TaskName $Task }
  } catch { Log ('task ' + $_.Exception.Message); Say 'لم تسمح سياسة الجهاز بالتشغيل التلقائي. راجع الدعم الفني في الوزارة.' 'Warning'; return }
  Say ("تم التثبيت. بدأ الحفظ الآن، ويعمل وحده كلما دخلت إلى ويندوز. تابع الحالة في إنجاز.`n`nالمجلد: $root" + $(if (-not $acl) { "`n`nتنبيه: لم يقبل هذا القرص حماية الحذف." } else { '' }))
}
function Main {
  $script:Fail = @{}; $script:Turn = 0; $mx = New-Object Threading.Mutex($false, 'Local\InjazArchive'); if (-not $mx.WaitOne(0)) { return }
  while ($true) {
    $wait = 900
    $raw = ''
    try { $raw = (Get-Content -LiteralPath $KeyFile -Raw).Trim(); $sec = New-Object Management.Automation.PSCredential('x', (ConvertTo-SecureString $raw)); Cycle ((Get-Content -LiteralPath $Cfg -Raw -Encoding UTF8 | ConvertFrom-Json).root) $sec.GetNetworkCredential().Password }
    catch {
      $m = [string]$_.Exception.Message; Log $m; $wait = 300
      # رُفض المفتاح: إن أُعيد التثبيت أثناء الدورة فالمفتاح تغيّر ويُكمل به، وإلا فُصل الجهاز من إنجاز فيتوقف
      if ($m -eq 'REVOKED') { Start-Sleep -Seconds $(if ($Once) { 0 } else { 20 }); $now = ''; try { $now = (Get-Content -LiteralPath $KeyFile -Raw).Trim() } catch { }; if ($now -and $now -ne $raw) { $wait = 5 } else { try { Unregister-ScheduledTask -TaskName $Task -Confirm:$false } catch { }; Remove-Item -LiteralPath $KeyFile -Force -ErrorAction SilentlyContinue; return } }
    }
    if ($Once) { return }
    Start-Sleep -Seconds $wait
  }
}
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12; [Net.ServicePointManager]::Expect100Continue = $false
try { if ($Run) { Main } else { Install } } catch { Log $_.Exception.Message; if ($Run) { exit 1 }; Say ('لم يكتمل التثبيت: ' + $_.Exception.Message) 'Error' }
