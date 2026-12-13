# frozen_string_literal: true

# One reading time per post, computed once, before anything renders (December 8, 2026).
#
# The post header, the blog index rows, the "Start here" card, the deck cards and the "read next" link
# used to count a post's words in two ways: the header from its rendered body at 230 words a minute, the
# rest from `post.content` at 180. `post.content` is rendered or not depending on which page asks first,
# so one post printed 13, 16 and 17 minutes in three places. Now every place prints `read_minutes`, set
# here from the words a reader sees: the source with front matter, Liquid tags, HTML tags, drawings,
# scripts, comments, image syntax and link targets taken out. A post full of figures is not over-counted.
module SiruiSite
  module ReadTime
    WORDS_PER_MINUTE = 230

    module_function

    def visible_text(source)
      text = source.to_s.dup
      text.gsub!(/\{%-?\s*comment\s*-?%\}.*?\{%-?\s*endcomment\s*-?%\}/m, " ")
      # Remove whole listings before stripping the delimiters. A longer fence can quote
      # a shorter one, and a longer closing fence is legal. Keep inline identifiers in prose.
      text.gsub!(%r{^ {0,3}((`|~)\2{2,}+)[^\n]*\n.*?^ {0,3}\1\2*[ \t]*\r?$}m, " ")
      text.gsub!(/\{%-?\s*highlight\b.*?%\}.*?\{%-?\s*endhighlight\s*-?%\}/m, " ")
      text.gsub!(%r{<pre\b[^>]*>.*?</pre\s*>}mi, " ")
      text.gsub!(/\{%-?\s*(?:end)?raw\s*-?%\}/, " ")
      text.gsub!(/\{%.*?%\}/m, " ")
      text.gsub!(/\{\{.*?\}\}/m, " ")
      text.gsub!(/<!--.*?-->/m, " ")
      text.gsub!(%r{<(script|style|svg|template)\b.*?</\1>}mi, " ")
      text.gsub!(/<[^>]+>/m, " ")
      text.gsub!(/!\[[^\]]*\]\([^)]*\)/, " ")
      text.gsub!(/\[\^[^\]]+\]:?/, " ")
      text.gsub!(/\[([^\]]*)\]\([^)]*\)/, '\1')
      text.gsub!(/^\s*\[[^\]]+\]:\s*\S+.*$/, " ")
      text.gsub!(/\{:[^}]*\}|\{#[^}]*\}/, " ")
      text
    end

    def word_count(source)
      visible_text(source).split(/\s+/).count { |token| token.match?(/[[:alnum:]]/) }
    end

    def minutes(source)
      [(word_count(source) / WORDS_PER_MINUTE.to_f).ceil, 1].max
    end

    def source_of(doc)
      if doc.data["external_source"] && !doc.data["feed_content"].to_s.empty?
        doc.data["feed_content"]
      else
        doc.content
      end
    end
  end
end

if defined?(Jekyll::Hooks)
  Jekyll::Hooks.register :site, :pre_render do |site|
    site.posts.docs.each do |post|
      post.data["read_minutes"] = SiruiSite::ReadTime.minutes(SiruiSite::ReadTime.source_of(post))
    end
  end
end
