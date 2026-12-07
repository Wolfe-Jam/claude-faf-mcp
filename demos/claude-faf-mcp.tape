# claude-faf-mcp in Claude Code: one prompt, the faf tools write project.faf,
# then Claude offers the goal from README.md and the user confirms it.
# A real run at 3x. Run from demos/ (vhs claude-faf-mcp.tape), signed in to
# Claude Code, and with folder /tmp/acme-api trusted once by hand. Each run
# is a new take: Claude words its cards its own way, so check the frames.
# The README's GIF holds its last frame for 3s (ffmpeg tpad).
Output "claude-faf-mcp.gif"

Set FontSize 16
Set Width 1240
Set Height 680
Set Theme "Dracula"
Set Padding 18
Set TypingSpeed 40ms
Set PlaybackSpeed 3.0

Hide
Type "sh setup-acme.sh && cd /tmp/acme-api && clear"
Enter
Sleep 45s
Type "sh $OLDPWD/run-claude.sh"
Enter
Sleep 30s
Show

Sleep 1s
Type "Set up this project with the faf tools"
Sleep 500ms
Enter
Sleep 35s
# The first card: tick the goal suggested from README.md
Sleep 4s
Enter
Sleep 9s
