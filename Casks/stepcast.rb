cask "stepcast" do
  version "0.3.0"
  sha256 "f2c8f8ff40aceb9ae73e6f1915defa9c25cf9c08b5c0f16e5f99b4db07e0a9d1"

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
