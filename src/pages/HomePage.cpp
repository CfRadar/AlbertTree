#include "pages/HomePage.hpp"
#include "backend/MongoService.hpp"
#include "novacpp/env.hpp"

void renderHomePage(np::RenderContext& np) {
    auto trees = MongoService::listTrees();
    std::string unlockIso = np::getEnvOr("UNLOCK_ISO", "2026-12-25T22:00:00+05:30");

    std::string previewJson = R"({"theme":"emerald","topper":"star","unlockIso":")" + unlockIso + R"(","gifts":[)"
        R"({"senderName":"Elena","message":"May your holidays be warm, bright, and full of joy.","color":"ruby","ornament":"box"},)"
        R"({"senderName":"Marco","message":"Every friend who opens your link adds a new 3D gift beneath your tree.","color":"gold","ornament":"star"},)"
        R"({"senderName":"Sofia","message":"Sealed until Dec 25 at 10:00 PM.","color":"frost","ornament":"bauble"},)"
        R"({"senderName":"Luca","message":"Drag anywhere to orbit 360 degrees around the tree.","color":"emerald","ornament":"heart"},)"
        R"({"senderName":"Giulia","message":"Built natively in C++17 with NovaCPP & MongoDB Atlas.","color":"violet","ornament":"bauble"}]})";

    np << R"html(
        <header class="alb-header">
            <a class="alb-brand" href="/">
                <span class="alb-brand-mark">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 5 11 9 11 4 18 20 18 15 11 19 11 12 2"/><line x1="12" y1="18" x2="12" y2="22"/></svg>
                </span>
                <span class="alb-brand-name">Albero</span>
                <span class="alb-brand-sub">Atelier 2026</span>
            </a>
            <div class="alb-nav-group">
                <span id="albero-countdown" class="alb-countdown-pill"><span class="alb-dot-live"></span>Dec 25 · 22:00</span>
                <button type="button" class="alb-btn icon-only active" title="Toggle Snow" aria-label="Toggle Snow" onclick="window.alberoToggleSnow(this)">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><line x1="12" y1="2" x2="12" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/><line x1="19.07" y1="4.93" x2="4.93" y2="19.07"/></svg>
                </button>
                <button type="button" class="alb-btn icon-only active" title="Toggle Rotation" aria-label="Toggle Rotation" onclick="window.alberoToggleSpin(this)">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
                </button>
            </div>
        </header>

        <main class="alb-landing">
            <section class="alb-landing-stage">
                <div id="albero-3d-stage"></div>
                <div class="alb-stage-caption">
                    <span>Drag to Orbit 360&deg;</span>
                    <span>Scroll to Zoom</span>
                    <span>Click Any Gift</span>
                </div>
            </section>

            <section class="alb-atelier-pane">
                <div class="alb-eyebrow">Interactive 3D Holiday Tree</div>
                <h1 class="alb-display-title">Albero <em>di Natale</em></h1>
                <p class="alb-lead">
                    Plant your own 3D Christmas tree and share a private link with friends. Each note placed beneath the branches adds a wrapped gift and ornament &mdash; all sealed until tonight, <strong style="color:var(--gold); font-weight:500;">December 25 at 10:00 PM</strong>.
                </p>

                <form class="alb-form" onsubmit="window.alberoCreateTree(event)">
                    <div class="alb-field">
                        <label for="ownerName">Your Name</label>
                        <input id="ownerName" name="ownerName" class="alb-input" type="text" placeholder="Anurag" required maxlength="48" />
                    </div>

                    <div class="alb-field">
                        <label for="title">Tree Title</label>
                        <input id="title" name="title" class="alb-input" type="text" placeholder="Anurag's Christmas Tree" maxlength="72" />
                    </div>

                    <div class="alb-row-2">
                        <div class="alb-field">
                            <label for="theme">Foliage Palette</label>
                            <select id="theme" name="theme" class="alb-select">
                                <option value="emerald">Alpine Emerald</option>
                                <option value="frosted">Frosted Silver</option>
                                <option value="midnight">Midnight Pine</option>
                            </select>
                        </div>
                        <div class="alb-field">
                            <label for="topper">Finial Topper</label>
                            <select id="topper" name="topper" class="alb-select">
                                <option value="star">Gilded Star</option>
                                <option value="angel">Crystal Halo</option>
                                <option value="bow">Velvet Bow</option>
                            </select>
                        </div>
                    </div>

                    <div class="alb-field">
                        <label for="welcomeMessage">Invitation Note (Optional)</label>
                        <textarea id="welcomeMessage" name="welcomeMessage" class="alb-textarea" rows="2" placeholder="Leave a holiday wish beneath my tree..." maxlength="180"></textarea>
                    </div>

                    <div id="create-tree-error" style="color:#f87171; font-size:0.82rem; min-height:16px;"></div>

                    <button type="submit" class="alb-btn primary" style="width:100%; padding:13px 20px; font-size:0.9rem;">
                        Create My 3D Tree
                    </button>
                </form>
            </section>
        </main>
    )html";

    // Recent Trees Gallery (shows all trees with instant client-side search)
    if (!trees.empty()) {
        np << "<section class='alb-gallery-section'><div class='alb-gallery-inner'>";
        np << ("<div class='alb-gallery-head' style='flex-wrap:wrap; gap:14px;'>"
               "<div><h2>All Planted Trees</h2><span style='font-size:0.78rem; color:var(--ink-muted); letter-spacing:0.1em; text-transform:uppercase;'>" + std::to_string(trees.size()) + " Active</span></div>"
               "<input id='alb-tree-search' class='alb-input' type='search' placeholder='Search by name or title...' style='max-width:280px;' oninput='window.alberoFilterTrees(this.value)' />"
               "</div>");
        np << "<div id='alb-gallery-grid' class='alb-gallery-grid'>";
        for (const auto& t : trees) {
            std::string card = "<a class='alb-tree-card' data-search='" + np::escapeHtml(t.title + " " + t.ownerName) + "' href='/tree/" + np::escapeHtml(t.slug) + "'>"
                + "<div style='display:flex; align-items:center; justify-content:space-between; gap:10px;'>"
                + "<span class='alb-tree-card-title'>" + np::escapeHtml(t.title) + "</span>"
                + "<span class='alb-seal-tag'>" + std::to_string(t.giftCount) + (t.giftCount == 1 ? " gift" : " gifts") + "</span>"
                + "</div>"
                + "<div style='font-size:0.8rem; color:var(--ink-muted);'>Curated by " + np::escapeHtml(t.ownerName) + " &middot; " + np::escapeHtml(t.theme) + "</div>"
                + "</a>";
            np << card;
        }
        np << "</div></div></section>";
    }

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
                    <p style="margin:0; font-size:0.84rem; color:var(--ink-secondary); line-height:1.5;">Return tonight at 10:00 PM to break the wax seal and read this message.</p>
                </div>
                <div id="gift-reader-body" class="alb-letter-card" style="display:none;"></div>
                <button type="button" class="alb-btn" onclick="window.alberoCloseGiftModal()" style="width:100%;">Close</button>
            </div>
        </div>
        <div id="albero-toast"></div>
    )html";

    np << ("<script id='albero-tree-data' type='application/json'>" + previewJson + "</script>");
}
