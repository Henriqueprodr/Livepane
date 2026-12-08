# Goes in github.com/Henriqueprodr/homebrew-tap/Casks/livepane.rb
# After a release: set version and sha256 (from SHA256SUMS.txt on the release page).
cask "livepane" do
  version "0.1.0"
  sha256 :no_check

  url "https://github.com/Henriqueprodr/Livepane/releases/download/v#{version}/Livepane-#{version}.zip"
  name "Livepane"
  desc "Live wallpapers with sunlight that follows the real sun"
  homepage "https://github.com/Henriqueprodr/Livepane"

  livecheck do
    url :url
    strategy :github_latest
  end

  depends_on macos: ">= :ventura"

  app "Livepane.app"

  # Ad-hoc signed, not notarized: strip quarantine so it opens without the Gatekeeper prompt.
  postflight do
    system_command "/usr/bin/xattr", args: ["-dr", "com.apple.quarantine", "#{appdir}/Livepane.app"]
  end

  uninstall quit: "io.github.henriqueprodr.livepane"

  zap trash: [
    "~/Library/Application Support/Livepane",
    "~/Library/Screen Savers/Livepane.saver",
    "~/Library/Containers/com.apple.ScreenSaver.Engine.legacyScreenSaver/Data/Library/Logs/Livepane saver.log",
    "~/Library/Preferences/io.github.henriqueprodr.livepane.plist",
    "~/Library/Caches/io.github.henriqueprodr.livepane",
    "~/Pictures/Livepane",
  ]
end
