# Run from the site root. The production compiler owns the bytes in both variants.
require "jekyll"
require_relative "../../../../_plugins/site_module_assets"
require "open3"
require "fileutils"

variant = ARGV.fetch(0)
raise unless %w[before after].include?(variant)
dir = File.join(".jekyll-cache/visual-qa/walk", variant)
FileUtils.mkdir_p(dir)
files = %w[controller walk-controls gamepad colliders virtual-joysticks walk-flight walk-destination]
files << "walk-entry" if variant == "after"
files.each do |name|
  path = "assets/js/home-scene/#{name}.mjs"
  if variant == "before"
    source, status = Open3.capture2("git", "show", "24d716c23:#{path}")
    raise path unless status.success?
    source.force_encoding("UTF-8")
  else
    source = File.read(path, encoding: "UTF-8")
  end
  File.binwrite(File.join(dir, "#{name}.mjs"), SiruiSite::ModuleAssets.compile(source.gsub("\r\n", "\n")))
end
