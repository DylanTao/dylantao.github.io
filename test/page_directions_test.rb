# After a Jekyll build, run bundle exec ruby test/page_directions_test.rb.
# Set SITE_DIR to inspect an alternate destination, e.g. a deployment under /al-folio.
require "minitest/autorun"
require "nokogiri"
require "uri"
require "liquid"
require "kramdown"
require "rouge"

class PageDirectionsTest < Minitest::Test
  ROOT = File.expand_path(ENV.fetch("SITE_DIR", "_site"))

  def setup
    @index = Nokogiri::XML(File.read(File.join(ROOT, "sitemap.xml")))
    canonical = html("/").at_css("link[rel=canonical]")["href"]
    @base = URI(canonical).path.delete_suffix("/")
  end

  def html(path)
    Nokogiri::HTML(File.read(File.join(ROOT, path, "index.html"), encoding: "UTF-8"))
  end

  def test_indexed_pages_have_one_continuation_with_working_local_links
    routes = @index.xpath("//*[local-name()='loc']").map { |node| URI(node.text).path.delete_prefix(@base) }
    routes.select! { |path| path.end_with?("/") }
    assert_includes routes, "/"
    assert_includes routes, "/publications/"
    # The roadmap is deliberately absent from the sitemap but is a public destination.
    (routes | ["/roadmap/"]).each do |route|
      page = html(route)
      closing = page.css("#main nav.blog-post-navigation, #main .publication-context-footer, a[data-leave]")
      assert_equal 1, closing.size, route
      links = closing.first.name == "a" ? closing : closing.css("a[href]")
      refute_empty links, route
      links.each do |link|
        href = URI(link["href"])
        assert_nil href.host, "#{route} → #{href}"
        assert href.path.start_with?("#{@base}/"), "#{route} → #{href} escaped the site prefix"
        target = href.path.delete_prefix(@base)
        refute_equal route, target, "Self-link on #{route}"
        target += "index.html" if target.end_with?("/")
        assert File.file?(File.join(ROOT, target)), "#{route} → #{href} has no destination"
      end
    end
  end

  def test_pages_load_their_own_styles_before_the_looks
    sheets = {
      "/" => %w[main papers house finishes],
      "/publications/" => %w[main papers finishes],
      "/publications/hotspot/" => %w[main papers finishes],
      "/projects/designweaver/" => %w[main finishes paper-pages],
      "/projects/what-happened-and-why/" => %w[main finishes paper-pages],
      "/cv/" => %w[main page-tools finishes],
      "/github-activity/" => %w[main page-tools finishes],
      "/roadmap/" => %w[main page-tools finishes],
      "/projects/" => %w[main finishes],
      "/projects/openai-build-week/" => %w[main build-week finishes],
      "/projects/graphics-lab/" => %w[main finishes],
      "/projects/graphics-performance/" => %w[main finishes],
      "/projects/light-paths/" => %w[main page-tools finishes],
      "/projects/homepage-desk-scene/" => %w[main finishes],
      "/projects/house-in-the-cliff/" => %w[main finishes],
      "/projects/website-revamp/" => %w[main house finishes],
      "/design-lab/" => %w[main house finishes],
      "/blog/" => %w[main finishes],
      "/blog/2026/build-your-portfolio-website/" => %w[main long-post finishes]
    }
    sheets.each do |route, expected|
      styles = html(route).css('link[rel="stylesheet"]').filter_map do |link|
        URI(link["href"]).path[%r{/assets/css/(main|build-week|house|papers|long-post|page-tools|finishes|paper-pages)\.css$}, 1]
      end
      assert_equal expected, styles, route
    end
    sheets.values.flatten.uniq.each do |name|
      assert File.size?(File.join(ROOT, "assets/css/#{name}.css")), name
    end
    selector = ".build-week-data-story"
    refute_includes File.read(File.join(ROOT, "assets/css/main.css")), selector
    assert_includes File.read(File.join(ROOT, "assets/css/build-week.css")), selector
  end

  def test_theme_download_precedes_the_inline_page_entry_hook
    %w[/projects/ /publications/ /cv/ /blog/ /projects/designweaver/].each do |route|
      head = html(route).css("head > *").to_a
      theme = head.index { |node| node["src"].to_s.include?("/assets/js/theme.js") }
      entry = head.index { |node| node.name == "script" && node.text.include?("pagereveal") }
      init = head.index { |node| node.name == "script" && node.text.include?("initTheme();") }
      assert_operator theme, :<, entry, route
      assert_operator entry, :<, init, route
      refute head.any? { |node| node["href"].to_s.include?("jekyll-pygments-themes-") }, route
      next unless route == "/cv/"

      assert_operator head.index { |node| node["href"].to_s.include?("/assets/css/al-folio-cv.css") }, :<, theme
    end
  end

  def test_code_themes_follow_rouge_blocks_and_the_dark_mode_setting
    partial = Liquid::Template.parse(File.read(File.expand_path("../_includes/code-themes.liquid", __dir__)))
    render = lambda do |source, dark|
      body = Kramdown::Document.new(source, syntax_highlighter: :rouge).to_html
      Nokogiri::HTML.fragment(partial.render!("content" => body, "site" => { "enable_darkmode" => dark })).css("link")
    end
    assert_empty render.call("An inline `word`.", true)
    block = "~~~ ruby\nputs 42\n~~~"
    assert_equal %w[highlight_theme_light], render.call(block, false).map { |node| node["id"] }
    links = render.call(block, true)
    assert_equal %w[highlight_theme_light highlight_theme_dark], links.map { |node| node["id"] }
    assert_equal "none", links.last["media"]
    head = File.read(File.expand_path("../_includes/head.liquid", __dir__))
    assert_operator head.index("include code-themes.liquid"), :<, head.index("initTheme();")
  end

  def test_old_paper_addresses_lead_directly_to_one_indexed_project_page
    routes = @index.xpath("//*[local-name()='loc']").map { |node| URI(node.text).path.delete_prefix(@base) }
    %w[designweaver what-happened-and-why].each do |slug|
      legacy = "/publications/#{slug}/"
      target = "/projects/#{slug}/"
      assert_equal 1, routes.count(target), slug
      refute_includes routes, legacy
      page = html(legacy)
      assert_equal ["#{@base}#{target}"], page.css("a[href]").map { |a| a["href"] }
      assert_equal "0; url=#{@base}#{target}", page.at_css('noscript meta[http-equiv="refresh"]')["content"]
      assert_includes page.at_css('meta[name="robots"]')["content"], "noindex"
      assert_equal html(target).at_css("link[rel=canonical]")["href"], page.at_css("link[rel=canonical]")["href"]
      script = page.at_css("script").text
      %w[location.replace location.search location.hash].each { |part| assert_includes script, part }
    end
  end

  def test_external_paper_notes_skip_redirect_projects
    %w[physion physion-plus-plus hotspot].each do |slug|
      links = html("/publications/#{slug}/").css(".publication-context-footer a").map { |a| a["href"] }
      refute_includes links, "#{@base}/projects/#{slug}/"
      resources = html("/publications/#{slug}/").css(".publication-context-actions a")
      assert resources.any? { |a| a.text.strip == "Paper site" && a["href"].start_with?("https://") }, slug
    end
  end
end
