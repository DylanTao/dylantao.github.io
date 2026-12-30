# frozen_string_literal: true

require "date"

# The public roadmap at /roadmap/, read from docs/todo.md at every build (December 11, 2026).
#
# Sirui asked for the to-do list on the site itself, "lively updated". An explicit backlog entry names the
# condition for another pass. docs/todo.md is already the one list that every model keeps current
# (AGENTS.md), so this reads it when the site is built instead of keeping a second copy. The deploy builds the
# site on every push that changes the list and once a day, so the page follows the list. It takes only the
# parts of the list that have a fixed form:
#
#   - "## Now": who is working on what (Who | Machine | Working on | Since | Last confirmed).
#   - The ladder of December 10: "### Rung N: name", then "- [ ] **Y1. Title.** ... _Machine: PC._", and a
#     step's first dated line ("  - **December 11, MacBook, begun.** ...").
#   - "## Open, in priority order": "### N. Title" with **State.**, **Fit.**, **Machine:**, **Size.** and the
#     checkboxes of its next steps.
#   - Every table whose first column holds items (W1, H2, 3D-A ...) and that has a State column.
#   - "## Waiting for Sirui": the questions only he can answer.
#
# A row's state is read from its first words: Done, Merged, Fixed or On `main` is done; Partly, Begun or In
# progress is in progress; Open, Not started or Later is open; Proposed or Waiting is for Sirui to decide; Not
# doing, Parked or Replaced by is parked. A row it cannot place is "noted". Text is cut to its first sentence.
#
# His own words are not copied to the page. The "His words" and "What he asked" columns are dictation, typed
# fast and sometimes blunt; a row from those tables is named by `_data/roadmap_titles.yml` (item id: a short
# public name) or, failing that, by its own heading in the list, or by the first sentence of its State.
# test/roadmap_test.rb holds the rules; `bundle exec ruby test/roadmap_test.rb` runs it.
module SiruiSite
  module Roadmap
    ITEM_ID = /\A(?:[A-Z]{1,2}\d{1,3}[a-z]?|3D-[A-Z])\z/.freeze
    # Columns whose text is written by the models about an item, safe to show as its name.
    NAME_COLUMNS = /\A(?:what he saw|what was found|the question|what|item name)\z/i.freeze

    STATUS_AT_START = [
      ["backlog", /\Abacklog\b/i],
      ["parked", /\A(?:not doing|parked|replaced by|dropped)\b/i],
      ["done", /\A(?:done|merged|fixed|answered|closed|shipped|recorded|built|live on main|on main|in main|(?:both|all) (?:\w+ )?(?:done|merged))\b/i],
      ["doing", /\A(?:partly|partially|begun|first pass|in progress|being built|running|started|(?:a )?standing|ongoing|round \w+ (?:is )?(?:on main|merged))\b/i],
      ["waiting", /\A(?:waiting|needs his|for him|asked|proposed)\b/i],
      ["open", /\A(?:open|not started|not built|to-?do|to build|later|not yet|planned|brief written|waits until)\b/i],
    ].freeze
    STATUS_ANYWHERE = [
      ["doing", /\b(?:is being built|being built|in progress|is running|are running|has begun|have begun)\b/i],
      ["waiting", /\b(?:waiting for (?:his|sirui)|until he has seen|when he chooses|for him to choose|still proposals?)\b/i],
      ["open", /\b(?:not started|not built|is open|are open|not read or corrected|nothing tracks|no record of|not refreshed)\b/i],
    ].freeze
    # A ladder step's dated line says how far it got: "**December 11, MacBook, begun.**".
    STEP_BEGUN = /(?<!not )(?<!not yet )\b(?:begun|in progress|partly|started|half done)\b/i.freeze
    # Opt in to one public sentence. Never fall through to the working notes
    # after the marker, or copy a stale next step onto a completed item.
    NEXT_STEP = /(?:\A|\s)_Next\. ([^_\n]+)\._(?:\s|\z)/.freeze
    FOLLOW_UP = /\b(?:open:|still to do|still weak|weak:|weak\b|left:|still owed|still mechanical|still slow|not merged|still needs?)/i.freeze
    NEEDS_SIRUI = /\b(?:waiting for his|needs his|his eye|his ear|his read|wants his|for him)\b/i.freeze
    # A state that only repeats its label adds nothing under it.
    BARE_STATE = /\A(?:open|not started|not built|later|done|merged|standing|in progress|partly|begun|to-?do)\z/i.freeze

    STATUS_LABELS = {
      "doing" => "In progress",
      "open" => "Open",
      "waiting" => "For Sirui",
      "backlog" => "Backlog",
      "noted" => "Noted",
      "parked" => "Parked",
      "done" => "Done",
    }.freeze
    STATUSES = STATUS_LABELS.keys.freeze
    # Parked work and notes without a clear state stay available under their own filters.
    REMAINING = %w[doing open waiting backlog].freeze
    # The same states inside a count: "9 done · 4 in progress · 1 for Sirui".
    COUNT_WORDS = STATUS_LABELS.to_h { |status, label| [status, status == "waiting" ? label.sub(/\AFor/, "for") : label.downcase] }.freeze

    module_function

    # The anchor GitHub gives a heading: lower case, punctuation dropped, spaces to hyphens, repeats numbered.
    def slug(text, seen = nil)
      base = plain(text).downcase.gsub(/[^\p{Word}\- ]/u, "").tr(" ", "-")
      return base unless seen

      count = seen[base]
      seen[base] = count.to_i + 1
      count.nil? ? base : "#{base}-#{count}"
    end

    # Markdown to plain text: links keep their words, code keeps its letters, emphasis and markup go.
    def plain(markdown)
      text = markdown.to_s.dup
      text.gsub!(/!\[[^\]]*\]\([^)]*\)/, "")
      text.gsub!(/\[([^\]]*)\]\([^)]*\)/, '\1')
      text.gsub!(/<[^>]+>/, "")
      text.gsub!("`", "")
      text.gsub!(/\*\*(.+?)\*\*/, '\1')
      text.gsub!(/(?<![\p{Word}*])\*(?!\s)(.+?)(?<!\s)\*(?![\p{Word}*])/, '\1')
      text.gsub!(/(?<![\p{Word}_])_(?!\s)(.+?)(?<!\s)_(?![\p{Word}_])/, '\1')
      text.gsub!("\\|", "|")
      text.gsub(/\s+/, " ").strip
    end

    # The first sentence, cut at a word to at most `limit` characters.
    def sentence(text, limit = 180)
      flat = plain(text)
      first = flat.split(/(?<=[.!?])\s+(?=["“(\[]?[[:upper:]\d])/, 2).first.to_s
      first = first.sub(/[.:;,]\z/, "")
      return first if first.length <= limit

      cut = first[0, limit]
      cut = cut[0, cut.rindex(" ")] if cut.rindex(" ").to_i > limit / 2
      "#{cut.sub(/[\s,;:.]+\z/, "")}…"
    end

    def status_of(state)
      text = plain(state).sub(/\A[^\p{Alnum}]+/, "")
      STATUS_AT_START.each { |status, pattern| return status if text.match?(pattern) }
      STATUS_ANYWHERE.each { |status, pattern| return status if text.match?(pattern) }
      "noted"
    end

    # A state written in lower case ("done, on main") starts with a capital, as the other rows do. Only a
    # state word is raised, so a text that opens with a command or a file name keeps its spelling.
    def capital(text)
      return text unless text.to_s.match?(/\A[a-z]/) && STATUS_AT_START.any? { |_, pattern| text.match?(pattern) }

      text[0].upcase + text[1..]
    end

    # Table cells, split on pipes that are not escaped and not inside code.
    def cells(line)
      row = line.strip.sub(/\A\|/, "").sub(/\|\z/, "")
      parts = []
      current = +""
      in_code = false
      escaped = false
      row.each_char do |char|
        if escaped
          current << char
          escaped = false
        elsif char == "\\"
          current << char
          escaped = true
        elsif char == "`"
          in_code = !in_code
          current << char
        elsif char == "|" && !in_code
          parts << current.strip
          current = +""
        else
          current << char
        end
      end
      parts << current.strip
    end

    def table_line?(line)
      line.to_s.lstrip.start_with?("|")
    end

    def separator?(line)
      line.to_s.strip.match?(/\A\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\z/)
    end

    # "December 9" or "December 9, from this file" as a date in the year of `today` (or the year before, if
    # that date would be after `today`). Nil when the text names no month and day.
    def date_in(text, today)
      match = plain(text).match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})\b/)
      return nil unless match && today

      month = Date::MONTHNAMES.index(match[1])
      day = match[2].to_i
      date = Date.new(today.year, month, day)
      date > today ? Date.new(today.year - 1, month, day) : date
    rescue ArgumentError
      nil
    end

    # Reads docs/todo.md. `titles` maps an item id to a public name for rows whose own name is his words.
    # `today` dates the "Now" rows; without it their age is not given.
    def parse(markdown, titles: {}, today: nil)
      lines = markdown.to_s.split("\n", -1)
      # Lines inside fenced code are not part of the list's structure.
      in_fence = false
      lines = lines.map do |line|
        if line.match?(/\A\s*(```|~~~)/)
          in_fence = !in_fence
          ""
        else
          in_fence ? "" : line
        end
      end

      seen = {}
      headings = []
      lines.each_with_index do |line, index|
        next unless (match = line.match(/\A(\#{1,6})\s+(.*?)\s*\#*\s*\z/))

        headings << { "index" => index, "level" => match[1].length, "text" => plain(match[2]), "anchor" => slug(match[2], seen) }
      end
      heading_at = headings.to_h { |heading| [heading["index"], heading] }
      item_headings = {}
      headings.each do |heading|
        next unless (match = heading["text"].match(/\A((?:[A-Z]{1,2}\d{1,3}|3D-[A-Z]))\.\s+(.+)\z/))

        item_headings[match[1]] ||= { "title" => match[2], "anchor" => heading["anchor"] }
      end

      result = {
        "now" => [],
        "waiting" => { "anchor" => nil, "items" => [] },
        "ladder" => nil,
        "streams" => [],
        "lists" => [],
      }

      h2 = nil
      h3 = nil
      index = 0
      while index < lines.length
        line = lines[index]
        if (heading = heading_at[index])
          if heading["level"] <= 2
            h2 = heading
            h3 = nil
          elsif heading["level"] == 3
            h3 = heading
          end
          index += 1
          next
        end

        if table_line?(line) && separator?(lines[index + 1]) && (index.zero? || !table_line?(lines[index - 1]))
          header = cells(line)
          rows = []
          cursor = index + 2
          while cursor < lines.length && table_line?(lines[cursor])
            rows << cells(lines[cursor])
            cursor += 1
          end
          read_table(result, h2, h3, header, rows, item_headings, titles, today)
          index = cursor
          next
        end
        index += 1
      end

      result["ladder"] = read_ladder(lines, headings)
      result["streams"] = read_streams(lines, headings)
      result["lists"].reject! { |list| list["items"].empty? }
      # One filter and one denominator for the original lists, audit findings and ladder.
      result["groups"] = result["lists"] + Array(result.dig("ladder", "rungs"))
      by_id = result["groups"].flat_map { |group| group["items"] }.to_h { |item| [item["id"], item] }
      result["groups"].each do |group|
        group["items"].each do |item|
          item["remaining"] = REMAINING.include?(item["status"])
          # Only explicit pairs refer to another task. IDs in older takeover notes can mean something else.
          pair = item["detail"]&.match(/\A(?:In progress|Done),? with (\S+)(.*)\z/i)
          next unless pair && (other = by_id[pair[1]]) && other["anchor"]

          item["related"] = {
            "id" => other["id"], "anchor" => other["anchor"],
            "name" => other["name"] || other["title"], "note" => pair[2],
          }
        end
        group["counts"] = counts(group["items"].map { |item| item["status"] })
        group["heading"] = titles.dig("groups", group["anchor"]) || group["title"] || "Rung #{group['number']} · #{group['name'].capitalize}"
      end
      result["totals"] = totals(result)
      states = result["totals"]["all"]
      remaining = states.values_at(*REMAINING).sum
      result["filters"] = { "remaining" => remaining }.merge(states).reject { |_, count| count.zero? }
      result["filters"]["all"] = result["totals"]["all"].values.sum
      result["labels"] = STATUS_LABELS.dup
      result["labels"]["remaining"] = "Remaining"
      result["labels"]["all"] = "All"
      result["count_words"] = COUNT_WORDS.dup
      result
    end

    def column(header, pattern)
      header.index { |cell| plain(cell).match?(pattern) }
    end

    def read_table(result, h2, h3, header, rows, item_headings, titles, today)
      section = h2 ? h2["text"] : ""
      if section.match?(/\ANow\b/i)
        result["now_anchor"] = h2["anchor"]
        who = column(header, /\Awho\z/i) || 0
        machine = column(header, /\Amachine\z/i)
        doing = column(header, /\Aworking on\z/i)
        since = column(header, /\Asince\z/i)
        confirmed = column(header, /\Alast (?:confirmed|updated|checked)\z/i)
        rows.each do |row|
          next if row.all?(&:empty?)

          confirmed_text = confirmed ? plain(row[confirmed]) : ""
          confirmed_on = date_in(confirmed_text, today)
          result["now"] << {
            "who" => plain(row[who]),
            "machine" => machine ? plain(row[machine]) : "",
            "doing" => doing ? sentence(row[doing].to_s, 220) : "",
            "since" => since ? plain(row[since]) : "",
            "confirmed" => confirmed_text,
            "days_since_confirmed" => confirmed_on ? (today - confirmed_on).to_i : nil,
          }
        end
        return
      end

      first = header.first.to_s.strip
      if section.match?(/\AWaiting for Sirui/i)
        result["waiting"]["anchor"] = h2["anchor"]
        rows.each do |row|
          next unless row[0].to_s.match?(ITEM_ID)

          result["waiting"]["items"] << { "id" => row[0], "question" => sentence(row[1].to_s, 200) }
        end
        return
      end

      return unless ["#", "item"].include?(first.downcase)

      state_column = header.index { |cell| cell.strip.casecmp?("state") }
      return unless state_column

      name_column = header.index { |cell| cell.strip.match?(NAME_COLUMNS) }
      place = h3 && !h3["text"].match?(/\AThe list\z/i) ? h3 : h2
      return unless place

      list = result["lists"].find { |entry| entry["anchor"] == place["anchor"] }
      unless list
        list = { "title" => place["text"], "anchor" => place["anchor"], "section" => section, "items" => [] }
        result["lists"] << list
      end

      rows.each do |row|
        id = row[0].to_s.strip
        next unless id.match?(ITEM_ID)

        state = row[state_column].to_s
        status = status_of(state)
        own = item_headings[id]
        name =
          if titles[id] && !titles[id].to_s.strip.empty?
            titles[id].to_s.strip
          elsif name_column
            sentence(row[name_column].to_s, 160)
          elsif own
            own["title"]
          else
            sentence(state, 160)
          end
        step = state[NEXT_STEP, 1] if %w[doing open].include?(status)
        detail = capital(sentence(plain(step || state).sub(/\ABacklog\.\s*/i, ""), 200))
        detail = nil if detail.empty? || detail.match?(BARE_STATE) || detail.casecmp?(name)
        list["items"] << {
          "id" => id,
          "name" => name,
          "status" => status,
          "label" => STATUS_LABELS.fetch(status),
          "detail" => detail,
          "follow_up" => status == "done" && plain(state).match?(FOLLOW_UP),
          "needs_sirui" => plain(state).match?(NEEDS_SIRUI),
          "anchor" => own ? own["anchor"] : place["anchor"],
        }
      end
    end

    def section_lines(lines, headings, start_heading)
      following = headings.find { |entry| entry["index"] > start_heading["index"] && entry["level"] <= start_heading["level"] }
      last = following ? following["index"] : lines.length
      ((start_heading["index"] + 1)...last).map { |line_index| lines[line_index] }
    end

    def read_ladder(lines, headings)
      top = headings.find { |entry| entry["level"] == 2 && entry["text"].match?(/ladder by difficulty/i) }
      return nil unless top

      rungs = headings.select do |entry|
        entry["level"] == 3 && entry["index"] > top["index"] && entry["text"].match?(/\ARung \d+/i) &&
          headings.none? { |other| other["level"] <= 2 && other["index"] > top["index"] && other["index"] < entry["index"] }
      end
      {
        "title" => top["text"],
        "anchor" => top["anchor"],
        "rungs" => rungs.map do |rung|
          match = rung["text"].match(/\ARung (\d+):?\s*(.*)\z/i)
          body = section_lines(lines, headings, rung)
          note = body.find { |text| !text.strip.empty? && !text.lstrip.start_with?("-") }
          items = []
          body.each do |text|
            if (item = text.match(/\A- \[( |x|X)\] \*\*(Y\d+)\.\s+(.+?)\*\*(.*)\z/))
              machine = item[4][/_Machine:\s*(.+?)\._/, 1]
              revisit = item[4][/_Backlog\.\s+(.+?)\._/, 1]
              status = item[1].casecmp?("x") ? "done" : "open"
              status = "backlog" if revisit && status == "open"
              detail = status == "backlog" ? revisit : item[4][NEXT_STEP, 1]
              items << {
                "id" => item[2],
                "title" => plain(item[3]).sub(/[.,:;]+\z/, ""),
                "status" => status,
                "detail" => detail && status != "done" ? plain(detail) : nil,
                "machine" => machine ? plain(machine) : nil,
                "result" => nil,
              }
            elsif (result = text.match(/\A\s{2,}- \*\*(.+?)\*\*/)) && items.last
              # Notes are newest first. A fresh measurement can omit the earlier progress marker.
              note_title = plain(result[1]).sub(/[.,:;]+\z/, "")
              items.last["result"] ||= note_title
              items.last["status"] = "doing" if items.last["status"] == "open" && note_title.match?(STEP_BEGUN)
            end
          end
          items.each do |item|
            item["label"] = STATUS_LABELS.fetch(item["status"])
            item["detail"] ||= item["result"]
          end
          number = match[1].to_i
          {
            "number" => number,
            "name" => match[2].to_s.strip,
            "anchor" => rung["anchor"],
            "note" => note ? sentence(note, 200) : nil,
            "items" => items,
            "done" => items.count { |item| item["status"] == "done" },
            "total" => items.length,
          }
        end,
      }
    end

    def read_streams(lines, headings)
      top = headings.find { |entry| entry["level"] == 2 && entry["text"].match?(/\AOpen, in priority order/i) }
      return [] unless top

      headings.select { |entry| entry["level"] == 3 && entry["index"] > top["index"] }
              .take_while { |entry| headings.none? { |other| other["level"] <= 2 && other["index"] > top["index"] && other["index"] < entry["index"] } }
              .filter_map do |entry|
        next unless (match = entry["text"].match(/\A(\d+)\.\s+(.+)\z/))

        body = section_lines(lines, headings, entry)
        joined = body.join("\n")
        state_line = body.find { |text| text.match?(/\A- \*\*State\.\*\*/) }
        fit = joined[/\*\*Fit\.\*\*\s*(.+?)(?=\s*\*\*|\n|\z)/, 1]
        fit ||= body.find { |text| text.match?(/\A- (?:Codex|Claude|Fable|Opus|Astra|Sol|Sirui)\b/) }&.sub(/\A- /, "")
        machine = joined[/\*\*Machine:\*\*\s*(.+?)(?=\s*\*\*|\n|\z)/, 1] || joined[/\*\*Machine:\s*([^*]+?)\.?\*\*/, 1]
        size = joined[/\*\*Size[.:]\*\*\s*(.+?)(?=\s*\*\*Detail|\n|\z)/, 1]
        steps = body.filter_map do |text|
          next unless (step = text.match(/\A\s*- \[( |x|X)\]\s+(.*)\z/))

          words = step[2]
          title = words[/\A\*\*(.+?)\*\*/, 1]
          { "text" => sentence(title || words, 150), "done" => step[1].casecmp?("x") }
        end
        done = steps.count { |step| step["done"] }
        {
          "number" => match[1].to_i,
          "title" => match[2],
          "anchor" => entry["anchor"],
          "state" => state_line ? sentence(state_line.sub(/\A- \*\*State\.\*\*\s*/, ""), 220) : nil,
          "fit" => fit ? sentence(fit, 160) : nil,
          "machine" => machine ? plain(machine).sub(/[.]\z/, "") : nil,
          "size" => size ? plain(size).sub(/[.]\z/, "") : nil,
          "steps" => steps,
          "open_steps" => steps.reject { |step| step["done"] }.map { |step| step["text"] },
          "done" => done,
          "total" => steps.length,
          "complete" => !steps.empty? && done == steps.length,
        }
      end
    end

    def counts(statuses)
      STATUSES.to_h { |status| [status, statuses.count(status)] }
    end

    def totals(result)
      ladder_items = result["ladder"] ? result["ladder"]["rungs"].flat_map { |rung| rung["items"] } : []
      list_items = result["lists"].flat_map { |list| list["items"] }
      all = counts(list_items.map { |item| item["status"] } + ladder_items.map { |item| item["status"] })
      {
        "all" => all,
        "list" => counts(list_items.map { |item| item["status"] }),
        "ladder" => counts(ladder_items.map { |item| item["status"] }),
        "ladder_open" => ladder_items.count { |item| item["status"] != "done" },
        "streams" => result["streams"].length,
        "streams_open" => result["streams"].count { |stream| !stream["complete"] },
        "stream_steps_open" => result["streams"].sum { |stream| stream["total"] - stream["done"] },
        "questions" => result["waiting"]["items"].length,
        "working_now" => result["now"].length,
      }
    end
  end
end

if defined?(Jekyll::Hooks)
  Jekyll::Hooks.register :site, :post_read do |site|
    source = File.join(site.source, "docs", "todo.md")
    if File.file?(source)
      begin
        titles = site.data["roadmap_titles"].is_a?(Hash) ? site.data["roadmap_titles"] : {}
        # The build clock helps calculate age. Only a dated entry records a check.
        site.data["roadmap"] = SiruiSite::Roadmap.parse(File.read(source, encoding: "UTF-8"), titles: titles, today: site.time.to_date)
      rescue StandardError => e
        Jekyll.logger.warn "Roadmap:", "docs/todo.md could not be read (#{e.class}: #{e.message}); /roadmap/ shows the link only."
      end
    end
  end
end
