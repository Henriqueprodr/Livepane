# Template for github.com/Henriqueprodr/homebrew-tap/Casks/livepane.rb; the tap holds the published copy.
# After a release: set version and sha256 (from SHA256SUMS.txt on the release page).
cask "livepane" do
  version "0.1.0"
  sha256 "741120ab2c5775bb819721146e3bd995ad12f2c20fb1f4cc3fb1b27872344f9e"

  url "https://github.com/Henriqueprodr/Livepane/releases/download/v#{version}/Livepane-#{version}.zip"
  name "Livepane"
  desc "Live wallpapers with sunlight that follows the real sun"
  homepage "https://github.com/Henriqueprodr/Livepane"

  livecheck do
    url :url
    strategy :github_latest
  end

  depends_on macos: :ventura

  app "Livepane.app"

  # Ad-hoc signed, not notarized: strip quarantine so it opens without the Gatekeeper prompt.
  postflight_steps do
    run "/usr/bin/xattr", args: ["-dr", "com.apple.quarantine", "{{appdir}}/Livepane.app"]
  end

  uninstall quit: "io.github.henriqueprodr.livepane"

  zap trash: [
    "~/Library/Application Support/Livepane",
    "~/Library/Caches/io.github.henriqueprodr.livepane",
    "~/Library/Containers/com.apple.ScreenSaver.Engine.legacyScreenSaver/Data/Library/Logs/Livepane saver.log",
    "~/Library/Preferences/io.github.henriqueprodr.livepane.plist",
    "~/Library/Screen Savers/Livepane.saver",
    "~/Pictures/Livepane",
  ]
end
