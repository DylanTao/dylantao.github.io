# After a Jekyll build, run bundle exec ruby test/page_directions_test.rb.
# Set SITE_DIR to inspect an alternate destination, e.g. a deployment under /al-folio.
require "minitest/autorun"
require "nokogiri"
require "uri"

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
      "/publications/designweaver/" => %w[main papers finishes],
      "/projects/designweaver/" => %w[main papers finishes],
      "/cv/" => %w[main finishes],
      "/blog/" => %w[main finishes],
      "/blog/2026/build-your-portfolio-website/" => %w[main long-post finishes]
    }
    sheets.each do |route, expected|
      styles = html(route).css('link[rel="stylesheet"]').filter_map do |link|
        URI(link["href"]).path[%r{/assets/css/(main|house|papers|long-post|finishes)\.css$}, 1]
      end
      assert_equal expected, styles, route
    end
    sheets.values.flatten.uniq.each do |name|
      assert File.size?(File.join(ROOT, "assets/css/#{name}.css")), name
    end
  end

  def test_citation_guides_link_to_local_project_stories_and_skip_redirects
    %w[designweaver what-happened-and-why].each do |slug|
      links = html("/publications/#{slug}/").css(".publication-context-footer a").map { |a| a["href"] }
      assert_includes links, "#{@base}/projects/#{slug}/"
      hero = html("/publications/#{slug}/").at_css(".publication-context-hero")
      assert_equal "#{@base}/projects/#{slug}/", hero.at_css("a.paper-sketch")["href"]
      assert_equal 1, hero.css("a").count { |a| a["href"].end_with?("/projects/#{slug}/") }
    end
    %w[physion physion-plus-plus hotspot].each do |slug|
      links = html("/publications/#{slug}/").css(".publication-context-footer a").map { |a| a["href"] }
      refute_includes links, "#{@base}/projects/#{slug}/"
      resources = html("/publications/#{slug}/").css(".publication-context-actions a")
      assert resources.any? { |a| a.text.strip == "Paper site" && a["href"].start_with?("https://") }, slug
    end
  end
end
