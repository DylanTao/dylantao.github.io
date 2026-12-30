require "date"
require "json"
require "minitest/autorun"
require "yaml"
require_relative "../_plugins/roadmap"

# /roadmap/ is read from docs/todo.md at every build (December 11, 2026). These tests hold the reading rules,
# and check that the real list still gives the page its parts and that his dictated words stay off it.
class RoadmapTest < Minitest::Test
  ROOT = File.expand_path("..", __dir__)
  Roadmap = SiruiSite::Roadmap

  FIXTURE = <<~MD
    # The todo list

    ## Now: who is working on what

    | Who         | Machine | Working on                                  | Since      | Last confirmed            |
    | ----------- | ------- | ------------------------------------------- | ---------- | ------------------------- |
    | Model One   | MacBook | The first rung. Then the second             | December 9 | December 10               |
    | Model Two   | PC      | The audit                                   | December 1 | December 2, from the list |

    ## Waiting for Sirui (put to him together)

    | #  | The question                                   | Where to look |
    | -- | ---------------------------------------------- | ------------- |
    | Q1 | Keep the name? It was proposed on December 7.  | The page      |

    ## December 7: the looks

    | Item | What he asked                       | State                                      |
    | ---- | ----------------------------------- | ------------------------------------------ |
    | L1   | "make it pop, the old one sucks"    | Done on main (abc1234). Next a second pass |
    | L2   | "something softer pls"              | Partly: the edge is soft on one side       |
    | L3   | "spidey style!!"                    | Not started                                |
    | L4   | "names?"                            | Proposed in the contract                   |
    | L5   | "old idea"                          | Not doing: his own decision                |
    | L6   | "a fire maybe"                      | Logs exist; unsure if built                |

    ### L6. A fire that burns

    ```
    ## Not a heading
    | Item | State |
    | ---- | ----- |
    | L9   | Done  |
    ```

    ## December 10: speed, polish and reach, as a ladder by difficulty

    ### Rung 1: low-hanging

    A session each for any current model. Read-only.

    - [x] **Y1. Count the files.** Read-only. _Machine: any._
      - **December 10, MacBook.** Counted.
    - [ ] **Y2. Hints for the browser.** One at a time.
      - **December 11, MacBook, begun.** Two tried.
    - [ ] **Y3. A third step.** _Machine: PC._

    ### Rung 3: hard

    For a stronger model.

    - [ ] **Y4. A port to WebGPU.**
    - [ ] **Y5. A faster loop.** _Backlog. Revisit if a profile shows a slow loop._
      - **December 12, begun.** Took a first reading.

    ## Open, in priority order

    ### 1. The painted world

    - **State.** Second pass live. More later.
    - **Next.**
      - [x] Paint the plants.
      - [ ] Check heat on a phone.
    - Codex directs the look.
    - **Size.** 1.5 to 3 billion tokens; 3 to 5 weeks.

    ## Done recently
  MD

  def parsed
    @parsed ||= Roadmap.parse(FIXTURE, titles: { "L1" => "Each look pushed to its edge" }, today: Date.new(2026, 12, 11))
  end

  def test_slug_matches_github_anchors_and_numbers_repeats
    seen = {}
    assert_equal "december-10-speed-polish-and-reach-as-a-ladder-by-difficulty",
                 Roadmap.slug("December 10: speed, polish and reach, as a ladder by difficulty", seen)
    assert_equal "what-remains", Roadmap.slug("What remains", seen)
    assert_equal "what-remains-1", Roadmap.slug("What remains", seen)
    assert_equal "15-research-and-speed", Roadmap.slug("15. Research and speed")
    assert_equal "the-sites-pages", Roadmap.slug("The site's pages")
  end

  def test_plain_keeps_the_words_of_links_and_code
    assert_equal "see the notes and bin/x.cjs, bold and italic",
                 Roadmap.plain("see [the notes](a.md#b) and `bin/x.cjs`, **bold** and _italic_ ![pic](p.webp)")
    assert_equal "a | b", Roadmap.plain("a \\| b")
  end

  def test_sentence_takes_the_first_sentence_and_cuts_at_a_word
    assert_equal "Done on main (abc1234)", Roadmap.sentence("Done on main (abc1234). Next a second pass.")
    long = Roadmap.sentence("word " * 60, 40)
    assert long.end_with?("…")
    assert long.length <= 41
    refute_match(/wor…\z/, long)
  end

  def test_status_is_read_from_the_first_words
    assert_equal "done", Roadmap.status_of("Done on main (abc1234)")
    assert_equal "done", Roadmap.status_of("**Merged** December 8")
    assert_equal "doing", Roadmap.status_of("Partly: one side")
    assert_equal "doing", Roadmap.status_of("A check of everything is running; more later")
    assert_equal "open", Roadmap.status_of("Not started")
    assert_equal "waiting", Roadmap.status_of("Proposed in the contract")
    assert_equal "parked", Roadmap.status_of("Not doing: his own decision")
    assert_equal "noted", Roadmap.status_of("Logs exist; unsure if built")
  end

  def test_a_lower_case_state_starts_with_a_capital_and_other_text_keeps_its_spelling
    assert_equal "Done, on main (abc1234)", Roadmap.capital("done, on main (abc1234)")
    assert_equal "In progress as M1, work/mug-form", Roadmap.capital("in progress as M1, work/mug-form")
    assert_equal "npm run build is slow", Roadmap.capital("npm run build is slow")
    assert_equal "main.css is the largest file", Roadmap.capital("main.css is the largest file")
  end

  def test_now_rows_are_read_by_column_name_and_dated
    first, second = parsed["now"]
    assert_equal "Model One", first["who"]
    assert_equal "MacBook", first["machine"]
    assert_equal "The first rung", first["doing"]
    assert_equal "December 9", first["since"]
    assert_equal 1, first["days_since_confirmed"]
    assert_equal "December 2, from the list", second["confirmed"]
    assert_equal 9, second["days_since_confirmed"]
  end

  def test_lists_show_public_names_and_never_the_dictation
    items = parsed["lists"].flat_map { |list| list["items"] }
    by_id = items.to_h { |item| [item["id"], item] }
    assert_equal %w[L1 L2 L3 L4 L5 L6], by_id.keys
    assert_equal "Each look pushed to its edge", by_id["L1"]["name"]
    assert_equal "A fire that burns", by_id["L6"]["name"]
    assert_equal "Partly: the edge is soft on one side", by_id["L2"]["name"]
    assert_equal %w[done doing open waiting parked noted], items.map { |item| item["status"] }
    assert_nil by_id["L3"]["detail"], "a bare state repeats its label"
    assert_equal "Done on main (abc1234)", by_id["L1"]["detail"]
    assert_equal "l6-a-fire-that-burns", by_id["L6"]["anchor"]
    text = JSON.generate(parsed)
    ["make it pop", "sucks", "softer pls", "spidey", "names?", "old idea", "a fire maybe"].each do |words|
      refute_includes text, words
    end
  end

  def test_references_link_only_explicit_pairs_with_known_targets
    entry = lambda do |state|
      Roadmap.parse(FIXTURE.sub("Not started", state), titles: { "L3" => "A third look" })["lists"].first["items"][2]
    end
    assert_equal({ "id" => "L6", "anchor" => "l6-a-fire-that-burns", "name" => "A fire that burns", "note" => " (details pending)" },
                 entry.call("In progress, with L6 (details pending)")["related"])
    assert_equal "L6", entry.call("In progress with L6").dig("related", "id")
    assert_nil entry.call("In progress with L9")["related"]
    assert_nil entry.call("Not started (was: takeover L6)")["related"]
  end

  def test_fenced_code_is_not_read_as_the_list
    refute(parsed["lists"].any? { |list| list["items"].any? { |item| item["id"] == "L9" } })
    refute(parsed["lists"].any? { |list| list["title"] == "Not a heading" })
  end

  def test_new_ladder_note_keeps_the_earlier_progress_and_shows_the_newest_result
    fixture = FIXTURE.sub("  - **December 11, MacBook, begun.") { |old| "  - **December 12, two lights.** Both matched.\n#{old}" }
    fixture = fixture.sub("A third step.**") { |title| "#{title}\n  - **December 12, not yet started.**" }
    steps = Roadmap.parse(fixture).fetch("ladder").fetch("rungs").first.fetch("items")
    assert_equal %w[done doing open], steps.map { |step| step["status"] }
    assert_equal "December 12, two lights", steps[1]["result"]
    assert_equal steps[1]["result"], steps[1]["detail"]
  end

  def test_the_ladder_reads_rungs_steps_and_how_far_each_got
    rungs = parsed["ladder"]["rungs"]
    assert_equal [1, 3], rungs.map { |rung| rung["number"] }
    hard, deferred = rungs.last["items"]
    assert_equal "open", hard["status"], "difficulty alone does not defer a task"
    assert_equal "backlog", deferred["status"]
    assert_equal "Revisit if a profile shows a slow loop", deferred["detail"]
    steps = rungs.first["items"]
    assert_equal %w[done doing open], steps.map { |step| step["status"] }
    assert_equal "Count the files", steps.first["title"]
    assert_equal "any", steps.first["machine"]
    assert_equal "December 11, MacBook, begun", steps[1]["result"]
    assert_equal "A session each for any current model", rungs.first["note"]
  end

  def test_streams_and_totals
    stream = parsed["streams"].first
    assert_equal "The painted world", stream["title"]
    assert_equal "Second pass live", stream["state"]
    assert_equal "Codex directs the look", stream["fit"]
    assert_equal "1.5 to 3 billion tokens; 3 to 5 weeks", stream["size"]
    assert_equal ["Check heat on a phone"], stream["open_steps"]
    refute stream["complete"]

    totals = parsed["totals"]
    assert_equal 2, totals["all"]["done"]
    assert_equal 2, totals["all"]["doing"]
    assert_equal 3, totals["all"]["open"]
    assert_equal 1, totals["all"]["backlog"]
    assert_equal 7, parsed["filters"]["remaining"]
    assert_equal %w[L2 L3 L4 Y2 Y3 Y4 Y5], parsed["groups"].flat_map { |g| g["items"] }.filter_map { |i| i["id"] if i["remaining"] }
    assert_equal 11, parsed["filters"]["all"]
    assert_equal 11, parsed["groups"].sum { |g| g["items"].length }
    assert_equal 1, totals["questions"]
    assert_equal 2, totals["working_now"]
    assert_equal "Keep the name?", parsed["waiting"]["items"].first["question"]
  end

  # The real list: the page keeps its parts, and no cell of his words reaches it.
  def test_the_real_list_gives_every_part_and_keeps_his_words_off_the_page
    source = File.read(File.join(ROOT, "docs", "todo.md"), encoding: "UTF-8")
    titles = YAML.safe_load(File.read(File.join(ROOT, "_data", "roadmap_titles.yml"), encoding: "UTF-8"))
    roadmap = Roadmap.parse(source, titles: titles, today: Date.today)

    refute_empty roadmap["now"], "the table of who is working on what"
    assert_operator roadmap["ladder"]["rungs"].length, :>=, 4
    items = roadmap["groups"].flat_map { |group| group["items"] }
    ids = items.map { |item| item["id"] }
    assert_equal ids.uniq, ids, "every counted task should have one row"
    # An estimate stays with its task when that task closes. New work still needs a range.
    effort = source.split(/^### Effort per item,.*$/, 2).last.split(/^## /, 2).first
    estimates = effort.lines.grep(/^\| [^|]+\|\s*\d/).flat_map do |row|
      _, tokens, duration, keys = Roadmap.cells(row)
      assert_match(/\A\d+(?:\.\d+)?–\d+(?:\.\d+)?\z/, tokens)
      assert_match(/hours?|day|week/, duration)
      keys.split(/,\s*/)
    end
    assert_equal estimates.uniq, estimates, "give each task one estimate"
    assert_empty estimates - ids, "estimate without a task"
    assert_empty items.select { |item| item["remaining"] }.map { |item| item["id"] } - estimates, "remaining tasks without an estimate"
    assert_empty (1..47).map { |n| "F#{n}" } - ids
    items.select { |item| item["status"] == "backlog" }.each { |item| refute_empty item["detail"] }
    assert_equal ids.size, roadmap["filters"]["all"]
    assert_equal items.map { |item| item["status"] }.tally, roadmap["filters"].except("all", "remaining")
    assert_operator roadmap["lists"].length, :>=, 5
    refute_empty roadmap["streams"]
    # Since December 11 the models decide small questions themselves, so the list may hold none for him.
    assert_kind_of Array, roadmap["waiting"]["items"]

    shown = JSON.generate(roadmap.slice("now", "waiting", "ladder", "streams", "lists"))
    words = dictation_cells(source)
    refute_empty words, "the words columns were found"
    leaked = words.select { |cell| shown.include?(cell) }
    assert_empty leaked, "his words reached the page; add a public name to _data/roadmap_titles.yml"
  end

  def test_next_steps_show_only_the_public_sentence_on_unfinished_rows
    fixture = FIXTURE.sub("Not started", "Open. _Next. Check on a phone._ Scratch notes.")
                     .sub("One at a time.", "One at a time. _Next. Measure the first paint._")
                     .sub("Count the files.**", "Count the files.** _Next. A stale step._")
    result = Roadmap.parse(fixture)
    rows = result["groups"].flat_map { |group| group["items"] }.to_h { |item| [item["id"], item] }
    assert_equal "Check on a phone", rows["L3"]["detail"]
    assert_equal "Measure the first paint", rows["Y2"]["detail"]
    assert_equal "doing", rows["Y2"]["status"]
    refute_includes JSON.generate(rows), "A stale step"
    refute_includes JSON.generate(rows), "Scratch notes"
  end

  def test_explicit_backlog_keeps_the_reason_and_yields_to_completion
    list = FIXTURE.sub("Not started", "Backlog. Try after the first print.")
    item = Roadmap.parse(list)["lists"].first["items"][2]
    assert_equal "backlog", item["status"]
    assert_equal "Try after the first print", item["detail"]
    checked = Roadmap.parse(list.sub("- [ ] **Y5", "- [x] **Y5"))
    assert_equal "done", checked["ladder"]["rungs"].last["items"].last["status"]
  end

  # Cells of the "His words" and "What he asked" columns, as plain text, long enough to be his own phrasing.
  def dictation_cells(source)
    cells = []
    header = nil
    words_column = nil
    source.each_line do |line|
      unless Roadmap.table_line?(line)
        header = nil
        next
      end
      next if Roadmap.separator?(line)

      row = Roadmap.cells(line)
      if header.nil?
        header = row
        words_column = row.index { |cell| cell.strip.match?(/\A(?:his words|what he asked)\z/i) }
        next
      end
      next unless words_column && row[words_column]

      text = Roadmap.plain(row[words_column])
      cells << text if text.length >= 25
    end
    cells
  end
end
