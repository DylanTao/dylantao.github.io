# bundle exec ruby bin/lab_css.rb <out.css>
# Compiles assets/css/main.scss the way Jekyll does (front matter stripped, the one Liquid value filled in,
# local _sass ahead of the theme gem's), so styles can be checked without a four-minute site build.
require "sass-embedded"
require "yaml"

root = ENV["SITE_ROOT"] || File.expand_path("..", __dir__)
config = YAML.safe_load(File.read(File.join(root, "_config.yml"), encoding: "utf-8"), aliases: true)
# Preview the full cascade unless one sheet was requested for a routed comparison.
sheets = ARGV[1] ? [ARGV[1]] : %w[main long-post papers house finishes]
started = Time.now
css = sheets.map do |sheet|
  raise "Unknown stylesheet" unless %w[main long-post papers house finishes].include?(sheet)
  source = File.read(File.join(root, "assets/css/#{sheet}.scss"), encoding: "utf-8")
  source = source.sub(/\A---.*?---\s*/m, "")
  source = source.gsub(/\{\{[^}]*site\.max_width[^}]*\}\}/, (config["max_width"] || "930px").to_s)
  raise "Liquid left in #{sheet}.scss" if source.include?("{{") || source.include?("{%")
  gem_sass = File.join(Gem::Specification.find_by_name("al_folio_core").gem_dir, "_sass")
  result = Sass.compile_string(source, load_paths: [File.join(root, "_sass"), gem_sass], style: :compressed, quiet_deps: true, verbose: false, logger: Sass::Logger.silent)
  result.css
end.join("\n")
File.write(ARGV[0], css, encoding: "utf-8")
puts "compiled #{css.bytesize} bytes in #{(Time.now - started).round(1)} s"
