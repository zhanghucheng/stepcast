cask "stepcast" do
  version "0.6.0"
  sha256 "46693bbc6ffc0b7d7fd4f00d797c4a32b72e0950fe93bdd8050989ec0bceb7d6"

  url "https://github.com/zhanghucheng/stepcast/releases/download/v#{version}/StepCast-macOS-v#{version}.dmg"
  name "StepCast"
  desc "1-click auto-zoom interactive SOP & bug-repro recorder (100% local-first)"
  homepage "https://stepcast.meloza.app/"

  depends_on macos: ">= :ventura"

  app "StepCast.app"

  zap trash: [
    "~/Library/Application Support/StepCast",
    "~/Library/Preferences/app.meloza.stepcast.plist",
  ]
end
