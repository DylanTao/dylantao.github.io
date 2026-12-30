# A film cut and a record after an interruption

A visitor can leave while a recording loads. If decoding finished when audio was suspended, the film remembered its shot and the cabinet remembered its side. Neither had started a voice. On return both treated that memory as a sign that playback had already started.

The player now marks a take that finished loading during the interruption. When the audio device returns it reads the live clock and plays the cached buffer once. A new shot, a stopped record or a visitor who has pressed Pause can still cancel the old take.

## Listening through the analyser

[Replay the comparison](sound.cjs) with `node artwork/concepts/looks/2026-12-30-audio-resume/sound.cjs` from the repository root with the site on port 8080. It compares the old module in `40491916b9` with the served one. Chromium loads the actual recordings, suspends the context before decoding and resumes at a playhead of 3.25 s. The caller repeats the playback request after resuming. An analyser reads the digital signal before a silent output.

| Recording          | Before | After                           | Downloads in each run |
| ------------------ | ------ | ------------------------------- | --------------------: |
| Coast at dawn      | Silent | One start at 3.25 s, peak 0.129 |                     1 |
| A Pocketful of Sky | Silent | One start at 3.25 s, peak 0.010 |                     1 |

The peaks establish signal presence. Device volume and speaker quality are separate listening checks. This exercises a suspended browser audio graph with the same playback callbacks that the site uses. It does not recreate an operating system interruption on a phone.
