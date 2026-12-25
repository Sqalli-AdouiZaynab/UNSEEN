# Local Windows speech for browsers without an English voice. Input is data only.
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
function Get-VoiceClip($Speaker,$text) {
    $voices=@([Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object {$_.Language -like 'en-*'})
    $name=if($Speaker -eq 'Alex'){'Microsoft David'}else{'Microsoft Zira'}
    $voice=$voices | Where-Object DisplayName -eq $name | Select-Object -First 1
    if(!$voice){$voice=if($Speaker -eq 'Alex'){$voices[0]}else{$voices[-1]}}
    if(!$voice){throw 'No local English voice'}
    $tts.Voice=$voice
    $tts.Options.IncludeWordBoundaryMetadata=$true
    $op=$tts.SynthesizeTextToStreamAsync($text)
    $asTask=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetGenericArguments().Count -eq 1
    } | Select-Object -First 1
    $type=[Windows.Media.SpeechSynthesis.SpeechSynthesisStream,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
    $stream=$asTask.MakeGenericMethod($type).Invoke($null,@($op)).GetAwaiter().GetResult()
    $words=@(foreach($track in $stream.TimedMetadataTracks){
        foreach($cue in $track.Cues){
            @{at=[int]$cue.StartTime.TotalMilliseconds;index=$cue.StartPositionInInput}
        }
    })
    $audio=New-Object IO.MemoryStream
    [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream).CopyTo($audio)
    $result=@{words=$words;wav=[Convert]::ToBase64String($audio.ToArray())}
    $stream.Dispose()
    $audio.Dispose()
    [Console]::WriteLine(($result | ConvertTo-Json -Compress -Depth 4))
}
$tts=[Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]::new()
try {
    while ($null -ne ($role=[Console]::In.ReadLine())) {
        $line=[Console]::In.ReadLine()
        if ($null -eq $line) {break}
        Get-VoiceClip $role ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($line)))
    }
} finally {
    $tts.Dispose()
}
