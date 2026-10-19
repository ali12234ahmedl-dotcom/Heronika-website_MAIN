$file = "c:\Users\Hustle\Desktop\Heronika-website_MAIN\NexCore-MC\src\pages\AdminPage.tsx"

# Read raw bytes and interpret as Latin-1 so we can do string ops on the raw byte values
$latin1 = [System.Text.Encoding]::GetEncoding(28591)
$bytes = [System.IO.File]::ReadAllBytes($file)
$text = $latin1.GetString($bytes)

# Garbled sequences are double-UTF-8 encoded characters
# Fix middle dot: Â· (C3 82 C2 B7) -> ·
$text = $text.Replace("`u{00C3}`u{0082}`u{00C2}`u{00B7}", "`u{00C2}`u{00B7}")

# Fix garbled pickaxe emoji sequences
# â›ï¸ and â› variants -> just remove them (replace with a clean label or nothing)
# We'll replace with "IGN:" style text instead of emoji
# â = C3 A2, › = C2 9B pattern
$badPickaxe1 = [char]0xC3 + [char]0xA2 + [char]0xC2 + [char]0x9B + [char]0xC3 + [char]0xAF + [char]0xC2 + [char]0xB8
$badPickaxe2 = [char]0xC3 + [char]0xA2 + [char]0xC2 + [char]0x9B
$text = $text.Replace($badPickaxe1, "IGN:")
$text = $text.Replace($badPickaxe2, "IGN:")

# Fix garbled person emoji ðŸ'¤
$badPerson = [char]0xC3 + [char]0xB0 + [char]0xC5 + [char]0xB8 + [char]0xE2 + [char]0x80 + [char]0x99 + [char]0xC2 + [char]0xA4
$text = $text.Replace($badPerson, "User:")

# Fix garbled note emoji ðŸ"
$badNote = [char]0xC3 + [char]0xB0 + [char]0xC5 + [char]0xB8 + [char]0xE2 + [char]0x80 + [char]0x9D
$text = $text.Replace($badNote, "Note:")

# Write back
$outBytes = $latin1.GetBytes($text)
[System.IO.File]::WriteAllBytes($file, $outBytes)
Write-Host "Fix complete. Total bytes: $($outBytes.Length)"

# Verify
$remaining = Select-String -Path $file -Pattern "â›"
Write-Host "Remaining garbled pickaxe occurrences: $($remaining.Count)"
