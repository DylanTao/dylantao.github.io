require "fileutils"
require "sass-embedded"

out = ARGV.fetch(0)
FileUtils.mkdir_p(out)
source = File.read("assets/css/site-icons.scss", encoding: "UTF-8").gsub("\r\n", "\n").split(/^---\s*$/, 3).last
%w[base local].each do |variant|
  content = variant == "base" ? source.split("/* Portfolio subsets.").first : source
  css = Sass.compile_string(content, load_paths: ["_sass"], style: :compressed).css
  File.binwrite(File.join(out, "#{variant}.css"), css)
end
