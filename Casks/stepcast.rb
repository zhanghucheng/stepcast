cask "stepcast" do
  version "0.3.0"
  sha256 "9d53a6eb14f36fe0f6f0ef23947f3474cbca76903d4fcc67b1809bff2d6823fe"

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
