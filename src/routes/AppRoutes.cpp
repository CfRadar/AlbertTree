#include "routes/AppRoutes.hpp"
#include "pages/HomePage.hpp"
#include "pages/TreePage.hpp"
#include "backend/MongoService.hpp"

namespace {

std::string extractJsonField(const std::string& body, const std::string& key) {
    std::string needle = "\"" + key + "\"";
    size_t pos = body.find(needle);
    if (pos == std::string::npos) return "";
    size_t colon = body.find(':', pos + needle.size());
    if (colon == std::string::npos) return "";
    size_t q = body.find('"', colon + 1);
    if (q == std::string::npos) return "";
    std::string out;
    bool esc = false;
    for (size_t i = q + 1; i < body.size(); ++i) {
        char c = body[i];
        if (esc) {
            switch (c) {
                case 'n': out.push_back('\n'); break;
                case 'r': out.push_back('\r'); break;
                case 't': out.push_back('\t'); break;
                default:  out.push_back(c);    break;
            }
            esc = false;
        } else if (c == '\\') {
            esc = true;
        } else if (c == '"') {
            break;
        } else {
            out.push_back(c);
        }
    }
    return out;
}

} // namespace

void registerAppRoutes(np::NovaBuilder& app) {
    // Pages
    app.route("/", renderHomePage);
    app.route("/tree/:slug", renderTreePage);

    app.get("/favicon.ico", [](const httplib::Request&, httplib::Response& res) {
        res.set_redirect("/assets/NovaCPP.png", 302);
    });

    // Health & Status APIs
    app.json("/api/status", [](const httplib::Request&) -> np::JsonResponse {
        return np::JsonResponse::ok(R"({"status":"online","version":"5.0.2","app":"Albero Christmas 3D","database":"MongoDB Atlas"})");
    });

    app.json("/api/health/mongo", [](const httplib::Request&) -> np::JsonResponse {
        std::string raw;
        if (MongoService::ping(raw)) return np::JsonResponse::ok(raw);
        return np::JsonResponse(R"({"ok":false,"error":"MongoDB bridge unreachable"})", 503);
    });

    // Trees & Gifts REST APIs backed by MongoDB Atlas
    app.get("/api/trees", [](const httplib::Request&, httplib::Response& res) {
        res.status = 200;
        res.set_content(MongoService::listTreesJson(), "application/json");
    });

    app.post("/api/trees", [](const httplib::Request& req, httplib::Response& res) {
        std::string ownerName = extractJsonField(req.body, "ownerName");
        std::string title = extractJsonField(req.body, "title");
        std::string theme = extractJsonField(req.body, "theme");
        std::string topper = extractJsonField(req.body, "topper");
        std::string welcomeMessage = extractJsonField(req.body, "welcomeMessage");

        TreeDoc created;
        std::string err;
        if (!MongoService::createTree(ownerName, title, theme, topper, welcomeMessage, created, err)) {
            res.status = 400;
            res.set_content(R"({"ok":false,"error":")" + np::escapeJsonString(err) + R"("})", "application/json");
            return;
        }
        res.status = 201;
        res.set_content(
            std::string(R"({"ok":true,"tree":{"slug":")") + np::escapeJsonString(created.slug)
            + R"(","ownerName":")" + np::escapeJsonString(created.ownerName)
            + R"(","title":")" + np::escapeJsonString(created.title)
            + R"(","theme":")" + np::escapeJsonString(created.theme)
            + R"(","topper":")" + np::escapeJsonString(created.topper)
            + R"(","unlockIso":")" + np::escapeJsonString(created.unlockIso)
            + R"(","giftCount":0}})",
            "application/json"
        );
    });

    app.get(R"(/api/trees/([a-z0-9-]+))", [](const httplib::Request& req, httplib::Response& res) {
        std::string slug = req.matches[1];
        TreeWithGifts data = MongoService::getTree(slug);
        if (!data.found) {
            res.status = 404;
            res.set_content(R"({"ok":false,"error":"Tree not found"})", "application/json");
            return;
        }
        res.status = 200;
        res.set_content(data.rawJson, "application/json");
    });

    app.post(R"(/api/trees/([a-z0-9-]+)/gifts)", [](const httplib::Request& req, httplib::Response& res) {
        std::string slug = req.matches[1];
        std::string senderName = extractJsonField(req.body, "senderName");
        std::string message = extractJsonField(req.body, "message");
        std::string color = extractJsonField(req.body, "color");
        std::string ornament = extractJsonField(req.body, "ornament");

        std::string rawOut, err;
        if (!MongoService::addGift(slug, senderName, message, color, ornament, rawOut, err)) {
            res.status = 400;
            res.set_content(R"({"ok":false,"error":")" + np::escapeJsonString(err) + R"("})", "application/json");
            return;
        }
        res.status = 201;
        res.set_content(rawOut, "application/json");
    });
}
