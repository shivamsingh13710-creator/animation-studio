const { withProjectBuildGradle } = require("@expo/config-plugins");

const originalModule = "com.arthenica:ffmpeg-kit-https";
const maintainedModule =
  "dev.ffmpegkit-maintained:ffmpeg-kit-https:6.0.3";
const substitution = `substitute module("${originalModule}")`;

module.exports = function withMaintainedFfmpegKit(config) {
  return withProjectBuildGradle(config, (config) => {
    if (config.modResults.language !== "groovy") {
      throw new Error("The maintained FFmpeg Kit plugin requires Groovy Gradle.");
    }

    if (config.modResults.contents.includes(substitution)) {
      return config;
    }

    const allProjectsBlock = "allprojects {";
    if (!config.modResults.contents.includes(allProjectsBlock)) {
      throw new Error("Could not locate the root allprojects block in build.gradle.");
    }

    config.modResults.contents = config.modResults.contents.replace(
      allProjectsBlock,
      `${allProjectsBlock}
    configurations.configureEach {
        resolutionStrategy.dependencySubstitution {
            ${substitution} using module("${maintainedModule}")
        }
    }`
    );

    return config;
  });
};
