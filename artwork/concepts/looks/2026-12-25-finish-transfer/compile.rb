# Run from this checkout with OUTPUT pointing outside the site.
require "fileutils"
require "open3"
require "sass-embedded"
require "yaml"

out = ENV.fetch("OUTPUT")
FileUtils.mkdir_p(out)
base, status = Open3.capture2("git", "show", "24d716c23:assets/css/finishes.scss")
abort "The original stylesheet is missing" unless status.success?
max_width = YAML.safe_load_file("_config.yml", aliases: true).fetch("max_width", "930px")
gem_sass = File.join(Gem::Specification.find_by_name("al_folio_core").gem_dir, "_sass")
files = {
  "before" => base,
  "finishes" => File.read("assets/css/finishes.scss"),
  "page-tools" => File.read("assets/css/page-tools.scss")
}
files.each do |label, text|
  source = text.sub(/\A---.*?---\s*/m, "").gsub(/\{\{[^}]*site\.max_width[^}]*\}\}/, max_width.to_s)
  abort "Unexpected Liquid in #{label}" if source.include?("{{") || source.include?("{%")
  result = Sass.compile_string(source, load_paths: [File.expand_path("_sass"), gem_sass],
                               style: :compressed, logger: Sass::Logger.silent)
  File.binwrite(File.join(out, "#{label}.css"), result.css)
  puts "#{label}: #{result.css.bytesize} bytes"
end
