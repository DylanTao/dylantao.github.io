# bundle exec ruby bin/lab_css.rb <out.css>
# Compiles assets/css/main.scss the way Jekyll does (front matter stripped, the one Liquid value filled in,
# local _sass ahead of the theme gem's), so styles can be checked without a four-minute site build.
require "sass-embedded"
require "yaml"

root = ENV["SITE_ROOT"] || File.expand_path("..", __dir__)
config = YAML.safe_load(File.read(File.join(root, "_config.yml"), encoding: "utf-8"), aliases: true)
source = File.read(File.join(root, "assets/css/main.scss"), encoding: "utf-8")
source = source.sub(/\A---.*?---\s*/m, "")
source = source.gsub(/\{\{[^}]*site\.max_width[^}]*\}\}/, (config["max_width"] || "930px").to_s)
raise "Liquid left in main.scss" if source.include?("{{") || source.include?("{%")
gem_sass = File.join(Gem::Specification.find_by_name("al_folio_core").gem_dir, "_sass")
started = Time.now
result = Sass.compile_string(source, load_paths: [File.join(root, "_sass"), gem_sass], style: :compressed, quiet_deps: true, verbose: false, logger: Sass::Logger.silent)
File.write(ARGV[0], result.css, encoding: "utf-8")
puts "compiled #{result.css.bytesize} bytes in #{(Time.now - started).round(1)} s"
