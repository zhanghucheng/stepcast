cask "stepcast" do
  version "0.3.0"
  sha256 "cf1462f1226e2a9aff21fbfdbebf52b4c87d0e3f905bf2d3bfe545103f4ee14e"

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
