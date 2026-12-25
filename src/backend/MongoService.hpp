#pragma once
#include <string>
#include <vector>

struct GiftDoc {
    std::string id;
    std::string senderName;
    std::string message;
    std::string color;
    std::string ornament;
    std::string createdAt;
};

struct TreeDoc {
    std::string slug;
    std::string ownerName;
    std::string title;
    std::string theme;
    std::string topper;
    std::string welcomeMessage;
    std::string unlockIso;
    int giftCount = 0;
    std::string createdAt;
};

struct TreeWithGifts {
    bool found = false;
    TreeDoc tree;
    std::vector<GiftDoc> gifts;
    std::string rawJson;
};

class MongoService {
public:
    static std::string bridgeUrl();
    static bool ping(std::string& rawOut);
    static std::string listTreesJson();
    static std::vector<TreeDoc> listTrees();
    static bool createTree(const std::string& ownerName,
                           const std::string& title,
                           const std::string& theme,
                           const std::string& topper,
                           const std::string& welcomeMessage,
                           TreeDoc& outTree,
                           std::string& outError,
                           const std::string& clientIp = "",
                           const std::string& userAgent = "");
    static TreeWithGifts getTree(const std::string& slug);
    static bool addGift(const std::string& slug,
                        const std::string& senderName,
                        const std::string& message,
                        const std::string& color,
                        const std::string& ornament,
                        std::string& outRawJson,
                        std::string& outError,
                        const std::string& clientIp = "",
                        const std::string& userAgent = "");
    static void logRequest(const std::string& ip,
                           const std::string& method,
                           const std::string& path,
                           const std::string& action,
                           const std::string& slug = "",
                           const std::string& userAgent = "");
};
