#include <node_api.h>

#include <cmath>
#include <cstdint>
#include <fstream>
#include <map>
#include <sstream>
#include <string>
#include <vector>

struct RuntimeState {
  std::string system = "gbc";
  std::string core_path = "";
  std::string rom_path = "";
  bool running = false;
  bool paused = false;
  uint32_t frame_count = 0;
  uint32_t width = 160;
  uint32_t height = 144;
  std::map<std::string, bool> inputs;
};

static RuntimeState g_state;

static void SetResolutionForSystem(const std::string& system) {
  if (system == "gbc") {
    g_state.width = 160;
    g_state.height = 144;
    return;
  }

  if (system == "gba") {
    g_state.width = 240;
    g_state.height = 160;
    return;
  }

  if (system == "snes") {
    g_state.width = 256;
    g_state.height = 224;
    return;
  }

  g_state.width = 320;
  g_state.height = 240;
}

static std::string GetString(napi_env env, napi_value value) {
  size_t length = 0;
  napi_get_value_string_utf8(env, value, nullptr, 0, &length);
  std::string result(length, '\0');
  napi_get_value_string_utf8(env, value, result.data(), length + 1, &length);
  return result;
}

static bool GetBool(napi_env env, napi_value value) {
  bool result = false;
  napi_get_value_bool(env, value, &result);
  return result;
}

static uint32_t GetUint32(napi_env env, napi_value value) {
  uint32_t result = 0;
  napi_get_value_uint32(env, value, &result);
  return result;
}

static void SetNamedString(napi_env env, napi_value object, const char* key, const std::string& value) {
  napi_value js_value;
  napi_create_string_utf8(env, value.c_str(), value.size(), &js_value);
  napi_set_named_property(env, object, key, js_value);
}

static void SetNamedBool(napi_env env, napi_value object, const char* key, bool value) {
  napi_value js_value;
  napi_get_boolean(env, value, &js_value);
  napi_set_named_property(env, object, key, js_value);
}

static void SetNamedUint32(napi_env env, napi_value object, const char* key, uint32_t value) {
  napi_value js_value;
  napi_create_uint32(env, value, &js_value);
  napi_set_named_property(env, object, key, js_value);
}

static napi_value CreateOkObject(napi_env env) {
  napi_value object;
  napi_create_object(env, &object);
  SetNamedBool(env, object, "ok", true);
  return object;
}

static std::vector<uint8_t> BuildFramePixels() {
  std::vector<uint8_t> pixels(g_state.width * g_state.height * 4, 255);

  uint32_t base_red = 100;
  uint32_t base_green = 180;
  uint32_t base_blue = 210;

  if (g_state.system == "gba") {
    base_red = 90;
    base_green = 130;
    base_blue = 255;
  } else if (g_state.system == "snes") {
    base_red = 245;
    base_green = 160;
    base_blue = 60;
  } else if (g_state.system == "n64") {
    base_red = 230;
    base_green = 120;
    base_blue = 180;
  } else if (g_state.system == "gbc") {
    base_red = 110;
    base_green = 235;
    base_blue = 180;
  }

  for (uint32_t y = 0; y < g_state.height; ++y) {
    for (uint32_t x = 0; x < g_state.width; ++x) {
      const size_t index = (y * g_state.width + x) * 4;
      const double wave =
          std::sin((static_cast<double>(x) + g_state.frame_count * 2.0) / 18.0) * 24.0 +
          std::cos((static_cast<double>(y) - g_state.frame_count) / 21.0) * 20.0;
      const double gradient = 36.0 + wave + (static_cast<double>(y) / g_state.height) * 110.0;
      const uint32_t pulse = g_state.inputs["A"] ? 40 : 0;
      const uint32_t warm = g_state.inputs["B"] ? 30 : 0;

      auto clamp = [](double value) -> uint8_t {
        if (value < 0) return 0;
        if (value > 255) return 255;
        return static_cast<uint8_t>(value);
      };

      pixels[index] = clamp(base_red * 0.45 + gradient + pulse);
      pixels[index + 1] = clamp(base_green * 0.55 + gradient);
      pixels[index + 2] = clamp(base_blue * 0.60 + gradient + warm);
      pixels[index + 3] = 255;
    }
  }

  if (!g_state.paused) {
    for (uint32_t y = 0; y < g_state.height; y += 2) {
      for (uint32_t x = 0; x < g_state.width; ++x) {
        const size_t index = (y * g_state.width + x) * 4;
        pixels[index] = static_cast<uint8_t>(pixels[index] * 0.86);
        pixels[index + 1] = static_cast<uint8_t>(pixels[index + 1] * 0.86);
        pixels[index + 2] = static_cast<uint8_t>(pixels[index + 2] * 0.86);
      }
    }
  }

  return pixels;
}

static bool SaveStateFile(const std::string& file_path) {
  std::ofstream file(file_path, std::ios::out | std::ios::trunc);
  if (!file.is_open()) {
    return false;
  }

  file << "system=" << g_state.system << "\n";
  file << "core_path=" << g_state.core_path << "\n";
  file << "rom_path=" << g_state.rom_path << "\n";
  file << "running=" << (g_state.running ? 1 : 0) << "\n";
  file << "paused=" << (g_state.paused ? 1 : 0) << "\n";
  file << "frame_count=" << g_state.frame_count << "\n";
  for (const auto& entry : g_state.inputs) {
    file << "input:" << entry.first << "=" << (entry.second ? 1 : 0) << "\n";
  }

  return true;
}

static bool LoadStateFile(const std::string& file_path) {
  std::ifstream file(file_path);
  if (!file.is_open()) {
    return false;
  }

  std::string line;
  while (std::getline(file, line)) {
    const size_t separator = line.find('=');
    if (separator == std::string::npos) {
      continue;
    }

    const std::string key = line.substr(0, separator);
    const std::string value = line.substr(separator + 1);

    if (key == "system") {
      g_state.system = value;
      SetResolutionForSystem(value);
    } else if (key == "core_path") {
      g_state.core_path = value;
    } else if (key == "rom_path") {
      g_state.rom_path = value;
    } else if (key == "running") {
      g_state.running = value == "1";
    } else if (key == "paused") {
      g_state.paused = value == "1";
    } else if (key == "frame_count") {
      g_state.frame_count = static_cast<uint32_t>(std::stoul(value));
    } else if (key.rfind("input:", 0) == 0) {
      g_state.inputs[key.substr(6)] = value == "1";
    }
  }

  return true;
}

static napi_value LoadCore(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value args[2];
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);

  if (argc >= 1) {
    g_state.system = GetString(env, args[0]);
    SetResolutionForSystem(g_state.system);
  }

  if (argc >= 2) {
    g_state.core_path = GetString(env, args[1]);
  }

  napi_value result = CreateOkObject(env);
  SetNamedString(env, result, "system", g_state.system);
  SetNamedString(env, result, "corePath", g_state.core_path);
  return result;
}

static napi_value UnloadCore(napi_env env, napi_callback_info info) {
  (void)info;
  g_state.core_path = "";
  g_state.rom_path = "";
  g_state.running = false;
  g_state.paused = false;
  g_state.frame_count = 0;
  return CreateOkObject(env);
}

static napi_value LoadROM(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value args[1];
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);

  if (argc >= 1) {
    g_state.rom_path = GetString(env, args[0]);
    g_state.frame_count = 0;
  }

  napi_value result = CreateOkObject(env);
  SetNamedString(env, result, "romPath", g_state.rom_path);
  return result;
}

static napi_value StartEmulation(napi_env env, napi_callback_info info) {
  (void)info;
  g_state.running = true;
  g_state.paused = false;
  napi_value result = CreateOkObject(env);
  SetNamedBool(env, result, "running", true);
  return result;
}

static napi_value PauseEmulation(napi_env env, napi_callback_info info) {
  (void)info;
  g_state.paused = true;
  napi_value result = CreateOkObject(env);
  SetNamedBool(env, result, "paused", true);
  return result;
}

static napi_value ResumeEmulation(napi_env env, napi_callback_info info) {
  (void)info;
  g_state.running = true;
  g_state.paused = false;
  napi_value result = CreateOkObject(env);
  SetNamedBool(env, result, "paused", false);
  return result;
}

static napi_value StopEmulation(napi_env env, napi_callback_info info) {
  (void)info;
  g_state.running = false;
  g_state.paused = false;
  napi_value result = CreateOkObject(env);
  SetNamedBool(env, result, "running", false);
  return result;
}

static napi_value RunFrame(napi_env env, napi_callback_info info) {
  (void)info;
  if (g_state.running && !g_state.paused) {
    g_state.frame_count += 1;
  }

  napi_value result = CreateOkObject(env);
  SetNamedUint32(env, result, "frameCount", g_state.frame_count);
  return result;
}

static napi_value GetFrameBuffer(napi_env env, napi_callback_info info) {
  (void)info;
  const std::vector<uint8_t> pixels = BuildFramePixels();

  napi_value result = CreateOkObject(env);
  SetNamedUint32(env, result, "width", g_state.width);
  SetNamedUint32(env, result, "height", g_state.height);
  SetNamedUint32(env, result, "frameCount", g_state.frame_count);

  void* buffer_data = nullptr;
  napi_value buffer_value;
  napi_create_buffer_copy(env, pixels.size(), pixels.data(), &buffer_data, &buffer_value);
  napi_set_named_property(env, result, "pixels", buffer_value);

  return result;
}

static napi_value SendInput(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value args[2];
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);

  if (argc >= 2) {
    g_state.inputs[GetString(env, args[0])] = GetBool(env, args[1]);
  }

  return CreateOkObject(env);
}

static napi_value SaveState(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value args[2];
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);

  uint32_t slot = 0;
  std::string file_path = "";

  if (argc >= 1) {
    slot = GetUint32(env, args[0]);
  }

  if (argc >= 2) {
    file_path = GetString(env, args[1]);
  }

  if (!file_path.empty()) {
    SaveStateFile(file_path);
  }

  napi_value result = CreateOkObject(env);
  SetNamedUint32(env, result, "slot", slot);
  SetNamedString(env, result, "filePath", file_path);
  return result;
}

static napi_value LoadState(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value args[2];
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);

  uint32_t slot = 0;
  std::string file_path = "";

  if (argc >= 1) {
    slot = GetUint32(env, args[0]);
  }

  if (argc >= 2) {
    file_path = GetString(env, args[1]);
  }

  if (!file_path.empty()) {
    LoadStateFile(file_path);
  }

  napi_value result = CreateOkObject(env);
  SetNamedUint32(env, result, "slot", slot);
  SetNamedString(env, result, "filePath", file_path);
  return result;
}

static napi_value TakeScreenshot(napi_env env, napi_callback_info info) {
  return GetFrameBuffer(env, info);
}

static napi_value GetSystemInfo(napi_env env, napi_callback_info info) {
  (void)info;
  napi_value result = CreateOkObject(env);
  SetNamedString(env, result, "system", g_state.system);
  SetNamedString(env, result, "corePath", g_state.core_path);
  SetNamedString(env, result, "romPath", g_state.rom_path);
  SetNamedBool(env, result, "running", g_state.running);
  SetNamedBool(env, result, "paused", g_state.paused);
  SetNamedUint32(env, result, "frameCount", g_state.frame_count);
  SetNamedUint32(env, result, "width", g_state.width);
  SetNamedUint32(env, result, "height", g_state.height);
  return result;
}

static napi_value Init(napi_env env, napi_value exports) {
  napi_property_descriptor descriptors[] = {
      {"loadCore", nullptr, LoadCore, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"unloadCore", nullptr, UnloadCore, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"loadROM", nullptr, LoadROM, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"startEmulation", nullptr, StartEmulation, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"pauseEmulation", nullptr, PauseEmulation, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"resumeEmulation", nullptr, ResumeEmulation, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"stopEmulation", nullptr, StopEmulation, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"runFrame", nullptr, RunFrame, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"getFrameBuffer", nullptr, GetFrameBuffer, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"sendInput", nullptr, SendInput, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"saveState", nullptr, SaveState, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"loadState", nullptr, LoadState, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"takeScreenshot", nullptr, TakeScreenshot, nullptr, nullptr, nullptr, napi_default, nullptr},
      {"getSystemInfo", nullptr, GetSystemInfo, nullptr, nullptr, nullptr, napi_default, nullptr}};

  napi_define_properties(env, exports, sizeof(descriptors) / sizeof(descriptors[0]), descriptors);
  return exports;
}

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
