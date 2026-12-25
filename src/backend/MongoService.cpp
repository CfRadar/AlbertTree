#include "backend/MongoService.hpp"
#include "novacpp/env.hpp"
#include "novacpp/fetch.hpp"
#include "novacpp/html.hpp"
#include <cctype>
#include <thread>

namespace {

std::string unescapeJson(const std::string& s) {
    std::string out;
    out.reserve(s.size());
    for (size_t i = 0; i < s.size(); ++i) {
        if (s[i] == '\\' && i + 1 < s.size()) {
            char n = s[++i];
            switch (n) {
                case 'n':  out.push_back('\n'); break;
                case 'r':  out.push_back('\r'); break;
                case 't':  out.push_back('\t'); break;
                case '"':  out.push_back('"');  break;
                case '\\': out.push_back('\\'); break;
                case '/':  out.push_back('/');  break;
                default:   out.push_back(n);    break;
            }
        } else {
            out.push_back(s[i]);
        }
    }
    return out;
}

std::string jsonGetString(const std::string& obj, const std::string& key, size_t fromPos = 0) {
    std::string needle = "\"" + key + "\"";
    size_t pos = obj.find(needle, fromPos);
    if (pos == std::string::npos) return "";
    size_t colon = obj.find(':', pos + needle.size());
    if (colon == std::string::npos) return "";
    size_t q = obj.find('"', colon + 1);
    if (q == std::string::npos) return "";
    std::string raw;
    bool esc = false;
    for (size_t i = q + 1; i < obj.size(); ++i) {
        char c = obj[i];
        if (esc) { raw.push_back('\\'); raw.push_back(c); esc = false; }
        else if (c == '\\') { esc = true; }
        else if (c == '"') { break; }
        else { raw.push_back(c); }
    }
    return unescapeJson(raw);
}

int jsonGetInt(const std::string& obj, const std::string& key, int fallback = 0) {
    std::string needle = "\"" + key + "\"";
    size_t pos = obj.find(needle);
    if (pos == std::string::npos) return fallback;
    size_t colon = obj.find(':', pos + needle.size());
    if (colon == std::string::npos) return fallback;
    size_t start = colon + 1;
    while (start < obj.size() && std::isspace(static_cast<unsigned char>(obj[start]))) ++start;
    size_t end = start;
    while (end < obj.size() && (std::isdigit(static_cast<unsigned char>(obj[end])) || obj[end] == '-')) ++end;
    if (end == start) return fallback;
    try { return std::stoi(obj.substr(start, end - start)); } catch (...) { return fallback; }
}

std::vector<std::string> splitTopLevelObjects(const std::string& arrayJson) {
    std::vector<std::string> items;
    bool inStr = false;
    bool esc = false;
    int depth = 0;
    size_t objStart = std::string::npos;
    for (size_t i = 0; i < arrayJson.size(); ++i) {
        char c = arrayJson[i];
        if (inStr) {
            if (esc) esc = false;
            else if (c == '\\') esc = true;
            else if (c == '"') inStr = false;
            continue;
        }
        if (c == '"') { inStr = true; continue; }
        if (c == '{') {
            if (depth == 0) objStart = i;
            ++depth;
        } else if (c == '}') {
            --depth;
            if (depth == 0 && objStart != std::string::npos) {
                items.push_back(arrayJson.substr(objStart, i - objStart + 1));
                objStart = std::string::npos;
            }
        }
    }
    return items;
}

std::string extractArraySlice(const std::string& json, const std::string& key) {
    std::string needle = "\"" + key + "\"";
    size_t pos = json.find(needle);
    if (pos == std::string::npos) return "[]";
    size_t start = json.find('[', pos + needle.size());
    if (start == std::string::npos) return "[]";
    bool inStr = false;
    bool esc = false;
    int depth = 0;
    for (size_t i = start; i < json.size(); ++i) {
        char c = json[i];
        if (inStr) {
            if (esc) esc = false;
            else if (c == '\\') esc = true;
            else if (c == '"') inStr = false;
            continue;
        }
        if (c == '"') { inStr = true; continue; }
        if (c == '[') ++depth;
        else if (c == ']') {
            --depth;
            if (depth == 0) return json.substr(start, i - start + 1);
        }
    }
    return "[]";
}

TreeDoc parseTreeObj(const std::string& obj) {
    TreeDoc t;
    t.slug = jsonGetString(obj, "slug");
    t.ownerName = jsonGetString(obj, "ownerName");
    t.title = jsonGetString(obj, "title");
    t.theme = jsonGetString(obj, "theme");
    t.topper = jsonGetString(obj, "topper");
    t.welcomeMessage = jsonGetString(obj, "welcomeMessage");
    t.unlockIso = jsonGetString(obj, "unlockIso");
    t.giftCount = jsonGetInt(obj, "giftCount", 0);
    t.createdAt = jsonGetString(obj, "createdAt");
    if (t.theme.empty()) t.theme = "emerald";
    if (t.topper.empty()) t.topper = "star";
    if (t.unlockIso.empty()) t.unlockIso = np::getEnvOr("UNLOCK_ISO", "2026-12-25T22:00:00+05:30");
    return t;
}

} // namespace

std::string MongoService::bridgeUrl() {
    return "http://127.0.0.1:" + np::getEnvOr("MONGO_BRIDGE_PORT", "27018");
}

bool MongoService::ping(std::string& rawOut) {
    auto res = np::get(bridgeUrl() + "/health");
    rawOut = res.body;
    return res.ok();
}

std::string MongoService::listTreesJson() {
    auto res = np::get(bridgeUrl() + "/trees");
    if (!res.ok()) return R"({"ok":false,"trees":[]})";
    return res.body;
}

std::vector<TreeDoc> MongoService::listTrees() {
    std::vector<TreeDoc> out;
    std::string raw = listTreesJson();
    std::string arr = extractArraySlice(raw, "trees");
    for (const auto& obj : splitTopLevelObjects(arr)) {
        TreeDoc t = parseTreeObj(obj);
        if (!t.slug.empty()) out.push_back(std::move(t));
    }
    return out;
}

bool MongoService::createTree(const std::string& ownerName,
                              const std::string& title,
                              const std::string& theme,
                              const std::string& topper,
                              const std::string& welcomeMessage,
                              TreeDoc& outTree,
                              std::string& outError,
                              const std::string& clientIp,
                              const std::string& userAgent) {
    std::string body = std::string("{")
        + R"("ownerName":")" + np::escapeJsonString(ownerName) + R"(",)"
        + R"("title":")" + np::escapeJsonString(title) + R"(",)"
        + R"("theme":")" + np::escapeJsonString(theme) + R"(",)"
        + R"("topper":")" + np::escapeJsonString(topper) + R"(",)"
        + R"("welcomeMessage":")" + np::escapeJsonString(welcomeMessage) + R"(",)"
        + R"("clientIp":")" + np::escapeJsonString(clientIp) + R"(",)"
        + R"("userAgent":")" + np::escapeJsonString(userAgent) + R"(")"
        + "}";

    auto res = np::post(bridgeUrl() + "/trees", body, {{"Content-Type", "application/json"}});
    if (!res.ok()) {
        outError = jsonGetString(res.body, "error");
        if (outError.empty()) outError = "MongoDB bridge error (" + std::to_string(res.status) + ")";
        return false;
    }
    outTree = parseTreeObj(res.body);
    return !outTree.slug.empty();
}

TreeWithGifts MongoService::getTree(const std::string& slug) {
    TreeWithGifts result;
    auto res = np::get(bridgeUrl() + "/trees/" + slug);
    if (!res.ok()) return result;

    result.found = true;
    result.rawJson = res.body;
    result.tree = parseTreeObj(res.body);

    std::string arr = extractArraySlice(res.body, "gifts");
    for (const auto& obj : splitTopLevelObjects(arr)) {
        GiftDoc g;
        g.id = jsonGetString(obj, "id");
        g.senderName = jsonGetString(obj, "senderName");
        g.message = jsonGetString(obj, "message");
        g.color = jsonGetString(obj, "color");
        g.ornament = jsonGetString(obj, "ornament");
        g.createdAt = jsonGetString(obj, "createdAt");
        if (g.color.empty()) g.color = "ruby";
        if (g.ornament.empty()) g.ornament = "box";
        result.gifts.push_back(std::move(g));
    }
    result.tree.giftCount = static_cast<int>(result.gifts.size());
    return result;
}

bool MongoService::addGift(const std::string& slug,
                           const std::string& senderName,
                           const std::string& message,
                           const std::string& color,
                           const std::string& ornament,
                           std::string& outRawJson,
                           std::string& outError,
                           const std::string& clientIp,
                           const std::string& userAgent) {
    std::string body = std::string("{")
        + R"("senderName":")" + np::escapeJsonString(senderName) + R"(",)"
        + R"("message":")" + np::escapeJsonString(message) + R"(",)"
        + R"("color":")" + np::escapeJsonString(color) + R"(",)"
        + R"("ornament":")" + np::escapeJsonString(ornament) + R"(",)"
        + R"("clientIp":")" + np::escapeJsonString(clientIp) + R"(",)"
        + R"("userAgent":")" + np::escapeJsonString(userAgent) + R"(")"
        + "}";

    auto res = np::post(bridgeUrl() + "/trees/" + slug + "/gifts", body, {{"Content-Type", "application/json"}});
    outRawJson = res.body;
    if (!res.ok()) {
        outError = jsonGetString(res.body, "error");
        if (outError.empty()) outError = "Failed to save gift (" + std::to_string(res.status) + ")";
        return false;
    }
    return true;
}

void MongoService::logRequest(const std::string& ip,
                              const std::string& method,
                              const std::string& path,
                              const std::string& action,
                              const std::string& slug,
                              const std::string& userAgent) {
    std::string url = bridgeUrl() + "/logs";
    std::string body = std::string("{")
        + R"("ip":")" + np::escapeJsonString(ip) + R"(",)"
        + R"("method":")" + np::escapeJsonString(method) + R"(",)"
        + R"("path":")" + np::escapeJsonString(path) + R"(",)"
        + R"("action":")" + np::escapeJsonString(action) + R"(",)"
        + R"("slug":")" + np::escapeJsonString(slug) + R"(",)"
        + R"("userAgent":")" + np::escapeJsonString(userAgent) + R"(")"
        + "}";
    std::thread([url, body]() {
        try {
            np::post(url, body, {{"Content-Type", "application/json"}});
        } catch (...) {}
    }).detach();
}
