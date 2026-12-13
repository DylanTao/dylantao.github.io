require "minitest/autorun"
require_relative "../_plugins/read_time"

# The reading time counts the words a reader sees, not the markup around them (December 8, 2026).
class ReadTimeTest < Minitest::Test
  def test_markup_drawings_and_liquid_add_no_words
    plain = "one two three four five"
    dressed = <<~MD
      {% comment %}a long note to the next editor about the figure below{% endcomment %}
      <figure class="pg-panel" aria-labelledby="x"><svg viewBox="0 0 10 10"><title>a drawing with words</title><path d="M0 0h10"/></svg>
      <p class="a-class another-class">one two</p></figure>
      {% include figures/teaser.svg id="x" %} {{ '/a/b/' | relative_url }}
      ![a picture's alt text](/assets/img/x.webp) [three four](https://example.com/a/long/link)[^note]
      five {: .reading-wide}
      <!-- a comment nobody sees -->
      <script>const words = "none of these count";</script>
    MD
    assert_equal SiruiSite::ReadTime.word_count(plain), SiruiSite::ReadTime.word_count(dressed)
  end

  def test_code_listings_are_not_prose_but_inline_code_still_counts
    source = <<~MD
      Use `index.md` here.
      ````text
      ```js
      words inside a nested example
      ```
      ````
        ~~~ruby
        puts "listing"
        ~~~~
      {% highlight html linenos %}<div>some text</div>{% endhighlight %}
      First<pre class="sample"><code>do not count</code></pre>last.
    MD
    assert_equal 5, SiruiSite::ReadTime.word_count(source)
    assert_equal 5, SiruiSite::ReadTime.word_count(source.gsub("\n", "\r\n"))
    assert_equal 1, SiruiSite::ReadTime.minutes("Example\n```js\n" + "word " * 500 + "\n```")
  end

  def test_minutes_round_up_at_230_words_and_never_show_zero
    assert_equal 1, SiruiSite::ReadTime.minutes("")
    assert_equal 1, SiruiSite::ReadTime.minutes((["word"] * 230).join(" "))
    assert_equal 2, SiruiSite::ReadTime.minutes((["word"] * 231).join(" "))
  end
end
