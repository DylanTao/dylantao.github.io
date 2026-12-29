# Run with bundle exec ruby test/publication_catalog_test.rb.
require "fileutils"
require "jekyll"
require "minitest/autorun"
require "nokogiri"
require "tmpdir"
require_relative "../_plugins/publication_catalog"
require_relative "../_plugins/project_catalog"

class PublicationCatalogTest < Minitest::Test
  ROOT = File.expand_path("..", __dir__)
  LOCAL = %w[designweaver what-happened-and-why].freeze
  EXTERNAL = %w[hotspot physion physion-plus-plus proactive-design-feedback the-authorship-line].freeze

  # Exercise Jekyll's real collection URLs, generated destinations and the site's
  # bibliography without needing a full build, external plugins or network access.
  def with_catalog(baseurl)
    Dir.mktmpdir do |source|
      %w[_bibliography _data _projects _includes/publications _layouts].each { |dir| FileUtils.mkdir_p(File.join(source, dir)) }
      files = %w[_bibliography/papers.bib _data/publication_constellation.yml _data/publication_context.yml _data/publication_lens.yml _includes/metadata.liquid llms.txt]
      files += %w[_layouts/publication.liquid _includes/publications/concept.liquid _includes/publications/workshop.liquid _includes/icon.liquid]
      files += %w[_data/publication_preview_sizes.yml _data/publication_preview_alt.yml]
      files += %w[_data/chi2027_workshop.yml _data/coauthors.yml _includes/publications/author.liquid _includes/publications/byline.liquid]
      files += (LOCAL + %w[hotspot physion]).map { |slug| "_projects/#{slug}.md" }
      files.each { |file| FileUtils.cp(File.join(ROOT, file), File.join(source, file)) }
      File.write(File.join(source, "_layouts/page.html"), "---\n---\n<head>{% include metadata.liquid %}</head>{{ content }}")
      site = Jekyll::Site.new(Jekyll.configuration(
        "source" => source,
        "destination" => File.join(source, "_site"),
        "url" => "https://dylantao.github.io",
        "baseurl" => baseurl,
        "scholar" => { "last_name" => ["Tao"], "first_name" => ["Sirui"] },
        "serve_og_meta" => true,
        "serve_schema_org" => true,
        "permalink" => "/blog/:year/:title/",
        "safe" => true,
        "quiet" => true,
        "collections" => { "projects" => { "output" => true } },
      ))
      site.read
      site.collections.fetch("projects").docs.each { |doc| doc.content = "" }
      [SiruiProjectCatalog::Generator, SiruiPublicationCatalog::Generator].sort.each { |generator| generator.new.generate(site) }
      site.render
      site.write
      yield site
    end
  end

  def test_only_public_reading_connections_reach_the_catalog
    with_catalog("/al-folio") do |site|
      catalog = JSON.parse(File.read(File.join(site.dest, "ai/publications.json")))
      known = catalog.fetch("papers").map { |paper| paper.fetch("key") }
      connections = catalog.fetch("connections")
      assert_equal 4, connections.size
      connections.each do |pair|
        assert_equal %w[earlier later relation topic], pair.keys.sort
        %w[earlier later].each { |field| assert_includes known, pair.fetch(field) }
        assert_includes %w[bridge extends], pair.fetch("relation")
        refute_empty pair.fetch("topic")
      end
      refute_match(/future-(major|minor)|rejection_records/, catalog.to_json)
    end
  end

  def test_workshop_deadlines_are_independent_of_the_seven_papers
    link = "https://chiaicreativity.github.io/workshop/"
    %w[_includes/home/news_publications.liquid _pages/publications.md].each do |path|
      assert_includes File.read(File.join(ROOT, path)), "include publications/workshop.liquid"
    end
    announcement = File.read(File.join(ROOT, "_news/announcement_7.md"))
    assert_includes announcement, "](#{link})"
    assert_includes announcement, "](#{link}#submission)"
    with_catalog("") do |site|
      template = Liquid::Template.parse(File.read(File.join(site.source, "_includes/publications/workshop.liquid")))
      render = lambda do |day|
        payload = { "time" => Time.local(2027, *day, 12), "data" => site.data, "scholar" => site.config["scholar"] }
        html = template.render!({ "site" => payload }, registers: { site: site, page: {} })
        Nokogiri::HTML.fragment(html)
      end
      open = render.call([2, 5])
      actions = ".publication-workshop-title, .publication-workshop-invite a"
      assert_equal [link, "#{link}#submission"], open.css(actions).map { |a| a["href"] }
      assert_equal link, open.at_css("a.publication-workshop-code")["href"]
      organizers = open.at_css(".publication-workshop-organizers")
      assert_equal ["Yaqing Yang", "Sirui Tao", "Vikram Mohanty", "Matthew K. Hong", "Sitong Wang",
                    "Tom Hope", "Dafna Shahaf", "Lingfei Wu", "Kosa Goucher-Lambert", "Chenhao Tan",
                    "Xiaojuan Ma", "Steven P. Dow", "Aniket (Niki) Kittur"], organizers.css("a, strong").map(&:text)
      assert_equal ["Sirui Tao"], organizers.css("strong").map(&:text)
      assert_equal 12, organizers.css("a[href^='https://']").map { |a| a["href"] }.uniq.size
      assert_equal "2027-02-05", open.at_css("time")["datetime"]
      assert_includes open.text, "W16"
      assert_includes open.text, "Co-organizer"
      [[2, 6], [5, 14]].each do |day|
        closed = render.call(day)
        assert_equal [link], closed.css(actions).map { |a| a["href"] }
        assert_equal organizers.text, closed.at_css(".publication-workshop-organizers").text
      end
      assert_empty render.call([5, 15]).css(".publication-workshop")
    end
  end

  def test_short_guide_and_downloads_link_to_the_same_publication
    ["", "/al-folio"].each do |baseurl|
      with_catalog(baseurl) do |site|
        guide = File.read(File.join(site.dest, "llms.txt"))
        papers = JSON.parse(File.read(File.join(site.dest, "ai/publications.json"))).fetch("papers")
        papers.each do |paper|
          slug = paper.fetch("slug")
          links = paper.fetch("links")
          record = links["source_url"] || links.fetch("doi")
          ris = File.read(File.join(site.dest, "ai/papers/#{slug}.ris"))
          assert_equal ["UR  - #{record}"], ris.lines(chomp: true).grep(/^UR  - /), slug
          assert_equal record, links.fetch("record")
          assert_equal paper.dig("citation", "ris"), ris.chomp
          entry = guide.lines.select { |line| line.include?("](#{links.fetch("markdown")})") }
          assert_equal 1, entry.size, slug
          assert_includes entry.first, paper.fetch("authors").first.fetch("family_name")
          assert_includes entry.first, "#{paper.fetch("abbreviation")} #{paper.fetch("year")}"
          assert_includes entry.first, paper["note"] if paper["note"]
          assert_includes entry.first, "](#{record})"
          assert_includes entry.first, "](#{links.fetch("citation_page")})"
        end
      end
    end
  end

  def test_paper_guides_and_craft_records_share_reviewed_claims
    ["", "/al-folio"].each do |baseurl|
      with_catalog(baseurl) do |site|
        pages = site.pages.to_h { |page| [page.url, page.content] }
        projects = JSON.parse(pages.fetch("/ai/projects.json")).fetch("projects").to_h { |project| [project.fetch("slug"), project] }
        papers = JSON.parse(pages.fetch("/ai/publications.json")).fetch("papers")
        catalog = site.data.fetch("publication_catalog")
        crafts = site.data.fetch("project_catalog")
        section = File.read(File.join(ROOT, "_pages/ai.md"))[%r{<section id="projects".*?</section>}m]
        html = Liquid::Template.parse(section).render!("catalog" => catalog, "project_catalog" => crafts)
        records = Nokogiri::HTML.fragment(html)
        papers.each do |paper|
          slug = paper.fetch("slug")
          md = pages.fetch("/ai/papers/#{slug}.md")
          assert_includes md, paper.dig("why_cite", "statement")
          assert_operator md.index("## Scope and boundaries"), :<, md.index("## Abstract")
          refute_match(/\.\.\n/, md)
          next unless LOCAL.include?(slug)

          project = projects.fetch(slug)
          assert_equal "publication-context", project.fetch("context_basis")
          assert_equal paper.fetch("key"), project.fetch("publication_key")
          assert_equal paper.dig("links", "markdown"), project.fetch("citation_guide")
          link = records.at_css("#project-#{slug} a[href='##{slug}']")
          assert_equal "Citation guide", link&.text
          assert_equal paper.dig("human", "limit"), project.fetch("boundary")
          assert_equal [paper.dig("human", "adds")], project.fetch("evidence")
          example = paper.dig("why_cite", "example")
          assert_includes example, "Tao et al. (#{paper.fetch('year')})"
          assert_includes md, example
          assert_includes md, paper.dig("why_cite", "locator")
          assert_includes md, paper.dig("links", "doi") || paper.dig("links", "source_url")
          craft = pages.fetch("/ai/projects/#{slug}.md")
          assert_includes craft, project.fetch("citation_guide")
          assert_includes craft, paper.dig("why_cite", "locator")
          refute_includes craft, "No separate research"
        end
        assert_equal "public-frontmatter-fallback", projects.fetch("hotspot").fetch("context_basis")
      end
    end
  end

  def test_local_papers_and_external_notes_at_root_and_under_a_prefix
    ["", "/al-folio"].each do |baseurl|
      with_catalog(baseurl) do |site|
        catalog = site.data.fetch("publication_catalog")
        pages = site.pages.to_h { |page| [page.url, page] }
        assert_equal EXTERNAL.sort, pages.values.filter_map { |page| page.data.dig("publication", "slug") }.sort
        assert_equal LOCAL.size + EXTERNAL.size, JSON.parse(pages.fetch("/ai/publications.json").content).fetch("papers").size
        catalog.fetch("papers").each do |paper|
          slug = paper.fetch("slug")
          local = LOCAL.include?(slug)
          note = pages.fetch("/publications/#{slug}/")
          path = local ? "/projects/#{slug}/" : "/publications/#{slug}/"
          canonical = "https://dylantao.github.io#{baseurl}#{path}"
          assert_equal canonical, paper.dig("links", "citation_page")
          assert_equal "#{baseurl}#{path}", paper.dig("links", "citation_page_path")
          assert_equal "#{canonical}#scholarly-article", catalog.dig("schema_org", "articles_by_key", paper.fetch("key"), "@id")
          md = pages.fetch("/ai/papers/#{slug}.md").content
          assert_includes md, "- Canonical citation page: #{canonical}"
          assert_includes md, "- Publications JSON: https://dylantao.github.io#{baseurl}/ai/publications.json"
          assert_equal paper.dig("citation", "bibtex"), pages.fetch("/ai/papers/#{slug}.bib").content.chomp
          assert_equal paper.dig("citation", "ris"), pages.fetch("/ai/papers/#{slug}.ris").content.chomp
          article = local ? site.collections.fetch("projects").docs.find { |doc| doc.url == path } : note
          assert_equal paper, article.data["publication"]
          assert_equal paper.fetch("authors").map { |author| author.fetch("bibtex_name") }, article.data["citation_authors"]
          if slug == "the-authorship-line"
            assert_nil article.data["citation_pdf_url"]
          else
            assert_equal paper.fetch("links").fetch("pdf"), article.data["citation_pdf_url"]
          end
          head = Nokogiri::HTML(File.read(article.destination(site.dest)))
          assert_equal [canonical], head.css("link[rel=canonical]").map { |element| element["href"] }
          assert_equal [canonical], head.css('meta[property="og:url"]').map { |element| element["content"] }
          assert_equal article.data["citation_authors"], head.css('meta[name="citation_author"]').map { |element| element["content"] }
          assert_equal Array(paper.dig("links", "pdf")), head.css('meta[name="citation_pdf_url"]').map { |element| element["content"] }
          actions = head.css(".publication-context-actions a").to_h { |link| [link.text.strip, link["href"]] }
          if %w[the-authorship-line proactive-design-feedback].include?(slug)
            preview = head.at_css(".paper-sketch img")
            assert_equal "#{baseurl}/assets/img/publication_preview/#{paper.fetch("preview")}", preview["src"]
            assert_operator preview["width"].to_i, :>, 0
            refute_empty preview["alt"]
            assert_empty head.css(".paper-sketch svg")
            assert_equal ["Sirui Tao"], head.css(".publication-context-byline strong").map(&:text)
          end
          case slug
          when "the-authorship-line"
            assert_equal "https://janelisite.github.io/case-authorship-line.html", actions["Paper site"]
            refute actions.key?("Read PDF")
          when "proactive-design-feedback"
            authors = head.css(".publication-context-byline a").to_h { |link| [link.text.strip, link["href"]] }
            assert_equal "https://jpan82.github.io/", authors["Jingwen Pan"]
            assert_equal "https://medium.com/@dsongger", authors["Seung Heon Song"]
            assert_includes paper.dig("provenance", "sources"), authors["Jingwen Pan"]
            assert_equal "https://howardhan.com/papers/han-chi27-proactive-feedback.pdf", actions["Read PDF"]
          end
          schemas = head.css('script[type="application/ld+json"]').map { |element| JSON.parse(element.text) }
          records = schemas.flat_map { |schema| schema.fetch("@graph", [schema]) }
                           .select { |item| %w[ScholarlyArticle CreativeWork].include?(item["@type"]) }
          assert_equal ["ScholarlyArticle"], records.map { |item| item.fetch("@type") }
          assert_equal canonical, records.first["url"]
          links = head.css(".publication-context-why a")
          comparison = paper.dig("human", "comparison")
          if comparison
            assert_includes md, "[#{links.first.text}](https://dylantao.github.io#{links.first["href"]}) #{comparison.fetch("text")}"
            assert_includes links.first.parent.text, comparison.fetch("text")
          end
          case slug
          when "physion"
            assert_equal ["#{baseurl}/publications/physion-plus-plus/"], links.map { |link| link["href"] }
            assert_includes links.first.text, "Physion++ poster abstract (CogSci 2023)"
          when "physion-plus-plus"
            assert_equal ["#{baseurl}/publications/physion/"], links.map { |link| link["href"] }
            assert_includes head.at_css(".publication-context-boundary").text, "separate NeurIPS paper"
          else
            assert_empty links
          end
          next unless local

          assert_equal "page", article.data["layout"]
          assert_match %r{^\d{4}/\d{2}/\d{2}$}, article.data["citation_publication_date"]
          assert_equal false, note.data["sitemap"]
          assert_equal false, note.data["search"]
          assert_nil note.data["layout"]
          assert_equal File.join(site.dest, "publications", slug, "index.html"), note.destination(site.dest)
          alias_page = Nokogiri::HTML(File.read(note.destination(site.dest)))
          assert_equal canonical, alias_page.at_css("link[rel=canonical]")["href"]
          assert_equal "#{baseurl}#{path}", alias_page.at_css("a")["href"]
          assert_equal "0; url=#{baseurl}#{path}", alias_page.at_css('noscript meta[http-equiv="refresh"]')["content"]
        end
      end
    end
  end
end
