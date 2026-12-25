#include "pages/TreePage.hpp"
#include "backend/MongoService.hpp"
#include "novacpp/env.hpp"

namespace {
std::string colorToHex(const std::string& c) {
    if (c == "gold")    return "#E6C87C";
    if (c == "emerald") return "#34A87B";
    if (c == "frost")   return "#7DB2D6";
    if (c == "violet")  return "#9A88C4";
    if (c == "rose")    return "#D47B8C";
    return "#C84B4B";
}
} // namespace

void renderTreePage(np::RenderContext& np, const std::map<std::string, std::string>& params) {
    std::string slug = params.count("slug") ? params.at("slug") : "";
    TreeWithGifts data = MongoService::getTree(slug);

    if (!data.found) {
        np << R"html(
            <div style="min-height:100vh; display:flex; align-items:center; justify-content:center; padding:32px;">
                <div class="alb-modal" style="text-align:center; align-items:center;">
                    <span class="alb-brand-mark" style="width:48px; height:48px;">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><polygon points="12 2 5 11 9 11 4 18 20 18 15 11 19 11 12 2"/><line x1="12" y1="18" x2="12" y2="22"/></svg>
                    </span>
                    <h1 style="font-family:var(--font-serif); font-size:2rem; margin:0;">Tree Not Found</h1>
                    <p style="color:var(--ink-secondary); margin:0; font-size:0.9rem;">This holiday link does not match an active tree.</p>
                    <a class="alb-btn primary" href="/" style="margin-top:6px;">Plant Your Own 3D Tree</a>
                </div>
            </div>
        )html";
        return;
    }

    const auto& t = data.tree;
    std::string publicUrl = np::getEnvOr("PUBLIC_URL", "");
    std::string fallbackUrl = publicUrl.empty() ? ("/tree/" + t.slug) : (publicUrl + "/tree/" + t.slug);

    std::string giftsJson = "[";
    for (size_t i = 0; i < data.gifts.size(); ++i) {
        if (i > 0) giftsJson += ",";
        const auto& g = data.gifts[i];
        giftsJson += R"({"id":")" + np::escapeJsonString(g.id)
                  + R"(","senderName":")" + np::escapeJsonString(g.senderName)
                  + R"(","message":")" + np::escapeJsonString(g.message)
                  + R"(","color":")" + np::escapeJsonString(g.color)
                  + R"(","ornament":")" + np::escapeJsonString(g.ornament) + R"("})";
    }
    giftsJson += "]";

    std::string treeJson = std::string("{")
        + R"("slug":")" + np::escapeJsonString(t.slug) + R"(",)"
        + R"("theme":")" + np::escapeJsonString(t.theme) + R"(",)"
        + R"("topper":")" + np::escapeJsonString(t.topper) + R"(",)"
        + R"("unlockIso":")" + np::escapeJsonString(t.unlockIso) + R"(",)"
        + R"("gifts":)" + giftsJson + "}";

    np << "<div class='alb-tree-viewport' nova-signals='{\"addGiftOpen\":false}'>";

    // Floating Minimal Top Header
    np << "<header class='alb-header'>";
    np << ("<a class='alb-brand' href='/'>"
           "<span class='alb-brand-mark'><svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8'><polygon points='12 2 5 11 9 11 4 18 20 18 15 11 19 11 12 2'/><line x1='12' y1='18' x2='12' y2='22'/></svg></span>"
           "<span class='alb-brand-name'>" + np::escapeHtml(t.title) + "</span></a>");
    np << "<div class='alb-nav-group'>";
    np << "<span id='albero-countdown' class='alb-countdown-pill'><span class='alb-dot-live'></span>Dec 25 · 22:00</span>";
    np << ("<span id='albero-gift-count' class='alb-seal-tag' style='padding:7px 13px; font-size:0.74rem;'>"
           + std::to_string(t.giftCount) + (t.giftCount == 1 ? " Gift" : " Gifts") + "</span>");
    np << R"html(
            <button type="button" class="alb-btn icon-only active" title="Toggle Snow" aria-label="Toggle Snow" onclick="window.alberoToggleSnow(this)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><line x1="12" y1="2" x2="12" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/><line x1="19.07" y1="4.93" x2="4.93" y2="19.07"/></svg>
            </button>
            <button type="button" class="alb-btn icon-only active" title="Toggle Rotation" aria-label="Toggle Rotation" onclick="window.alberoToggleSpin(this)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
            </button>
            <button type="button" class="alb-btn" onclick="window.alberoCopyLink()">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                <span>Share Link</span>
            </button>
            <button type="button" class="alb-btn primary" nova-on-click="addGiftOpen = true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>
                <span>Place a Gift</span>
            </button>
        </div>
    </header>
    )html";

    // Full-Bleed 3D Stage
    np << "<div id='albero-3d-stage'></div>";
    np << R"html(
        <div class="alb-stage-caption">
            <span>Drag to Orbit 360&deg;</span>
            <span>Scroll to Zoom</span>
            <span>Click Any Gift Box</span>
        </div>
    )html";

    // Floating Frosted Glass Guestbook Panel
    np << "<aside class='alb-dock-panel'>";
    np << ("<div><div class='alb-eyebrow' style='margin-bottom:6px;'>Curated Tree</div>"
           "<h1 class='alb-dock-title'>" + np::escapeHtml(t.ownerName) + "'s Tree</h1>"
           + (t.welcomeMessage.empty()
              ? std::string("<p class='alb-dock-note'>Share this link with friends to place wrapped gifts beneath the tree.</p>")
              : ("<p class='alb-dock-note'>&ldquo;" + np::escapeHtml(t.welcomeMessage) + "&rdquo;</p>"))
           + "</div>");

    np << ("<div class='alb-share-box'><span id='albero-share-url' data-slug='" + np::escapeHtml(t.slug) + "'>" + np::escapeHtml(fallbackUrl)
           + "</span><button type='button' class='alb-btn' style='padding:5px 11px; font-size:0.74rem;' onclick='window.alberoCopyLink()'>Copy</button></div>");

    np << "<button type='button' class='alb-btn primary' style='width:100%; padding:11px;' nova-on-click='addGiftOpen = true'>Place a Gift Beneath Tree</button>";

    np << "<div class='alb-divider'></div>";
    np << "<div class='alb-list-header'><span>Gifts Placed</span><span>Opens 22:00</span></div>";

    np << "<div id='albero-gift-list' class='alb-gift-list'>";
    if (data.gifts.empty()) {
        np << "<div id='albero-no-gifts' class='alb-empty-note'>The snowy base is waiting. Share your link or place the first 3D gift box above.</div>";
    } else {
        for (size_t i = 0; i < data.gifts.size(); ++i) {
            const auto& g = data.gifts[i];
            std::string hex = colorToHex(g.color);
            std::string row = "<button type='button' class='alb-gift-row' data-gift-index='" + std::to_string(i) + "'>"
                + "<span class='alb-gift-swatch' style='background:" + hex + "; color:" + hex + ";'></span>"
                + "<span class='alb-gift-info'><strong>" + np::escapeHtml(g.senderName) + "</strong>"
                + "<small>" + np::escapeHtml(g.ornament) + " &middot; Click to open</small></span>"
                + "<span class='alb-seal-tag'>22:00</span>"
                + "</button>";
            np << row;
        }
    }
    np << "</div>";
    np << "<a href='/' class='alb-btn' style='width:100%;'>Plant Your Own Tree</a>";
    np << "</aside>";

    // 0ms nova-signals Add Gift Modal
    np << ("<div class='alb-modal-backdrop open' nova-show='addGiftOpen' style='display:none;' onclick='if(event.target===this){ const s=window._novaFindSignalScope(this); if(s){ s._novaSignals.addGiftOpen=false; window._novaRenderSignals(s); } }'>");
    np << "<div class='alb-modal'>";
    np << ("<div class='alb-modal-head'><h2>Leave a Gift for " + np::escapeHtml(t.ownerName) + "</h2>"
           "<button type='button' class='alb-btn icon-only' nova-on-click='addGiftOpen = false'>&times;</button></div>");
    np << ("<form class='alb-form' onsubmit=\"window.alberoAddGift(event, '" + np::escapeHtml(t.slug) + "', '" + np::escapeHtml(t.unlockIso) + "')\">");
    np << R"html(
                <div class="alb-field">
                    <label for="senderName">Your Name</label>
                    <input id="senderName" name="senderName" class="alb-input" type="text" placeholder="Secret Santa or your name" required maxlength="48" />
                </div>
                <div class="alb-row-2">
                    <div class="alb-field">
                        <label for="color">Wrap Color</label>
                        <select id="color" name="color" class="alb-select">
                            <option value="ruby">Velvet Crimson</option>
                            <option value="gold">Champagne Gold</option>
                            <option value="emerald">Alpine Emerald</option>
                            <option value="frost">Winter Slate</option>
                            <option value="violet">Nocturne Plum</option>
                            <option value="rose">Dusty Rose</option>
                        </select>
                    </div>
                    <div class="alb-field">
                        <label for="ornament">3D Ornament</label>
                        <select id="ornament" name="ornament" class="alb-select">
                            <option value="box">Gift Cube</option>
                            <option value="bauble">Glass Bauble</option>
                            <option value="star">Faceted Star</option>
                            <option value="heart">Cut Gem</option>
                        </select>
                    </div>
                </div>
                <div class="alb-field">
                    <label for="message">Private Note (Unlocks Dec 25 · 10:00 PM)</label>
                    <textarea id="message" name="message" class="alb-textarea" rows="3" placeholder="Write your Christmas wish..." required maxlength="400"></textarea>
                </div>
                <div id="add-gift-error" style="color:#f87171; font-size:0.82rem; min-height:16px;"></div>
                <button type="submit" class="alb-btn primary" style="width:100%; padding:12px;">Place Gift Beneath Tree</button>
            </form>
        </div>
    </div>
    )html";

    // Gift Reader Modal
    np << R"html(
        <div id="gift-reader-modal" class="alb-modal-backdrop" onclick="if(event.target===this) window.alberoCloseGiftModal()">
            <div class="alb-modal">
                <div class="alb-modal-head">
                    <h2 id="gift-reader-sender">Gift</h2>
                    <span id="gift-reader-badge" class="alb-seal-tag"></span>
                </div>
                <div id="gift-reader-seal" class="alb-wax-seal">
                    <div class="alb-wax-medallion">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    </div>
                    <strong style="font-family:var(--font-serif); font-size:1.35rem; font-weight:500;">Sealed Until Dec 25 &middot; 10:00 PM</strong>
                    <p style="margin:0; font-size:0.84rem; color:var(--ink-secondary); line-height:1.5;">This wrapped gift rests beneath the tree and opens automatically tonight at 10:00 PM.</p>
                </div>
                <div id="gift-reader-body" class="alb-letter-card" style="display:none;"></div>
                <button type="button" class="alb-btn" onclick="window.alberoCloseGiftModal()" style="width:100%;">Close</button>
            </div>
        </div>
        <div id="albero-toast"></div>
    )html";

    np << ("<script id='albero-tree-data' type='application/json'>" + treeJson + "</script>");
    np << "</div>";
}
