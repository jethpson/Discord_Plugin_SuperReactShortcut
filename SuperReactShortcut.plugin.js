/**
 * @name SuperReactShortcut
 * @author Jakei
 * @description Hold Ctrl while clicking a reaction to send it as a Super Reaction.
 * @version 1.0.3
 */

module.exports = class SuperReactShortcut
{

    start()
    {

        this._lastMessageContext = null;
        this.isThrottled = false; // prevent API flooding

        this.contextHandler = (event) => {
            const messageElement = event.target.closest('[class*="message_"]');
            if (!messageElement) return;
            const fiber = BdApi.ReactUtils.getInternalInstance(messageElement);
            if (!fiber) return;
            let current = fiber;

            while (current) {
                const props = current.pendingProps || current.memoizedProps;
                if (props?.message) {
                    this._lastMessageContext = {
                        messageId: props.message.id,
                        channelId: props.message.channel_id
                    };
                    break;
                }

                current = current.return;
            }
        };

        this.clickHandler = (event) => {
            if (!event.ctrlKey && !event.metaKey) return;

            if (this.isThrottled)
            {

                console.warn("[SRS] Request blocked by internal 2-second safety cooldown to protect your account.");
                event.preventDefault();
                event.stopPropagation();
                return;
            }

            const target = event.target;
            if (!target) return;

            const isReactionBtn   = target.closest('[class*="reaction_"]');
            const isPickerItem    = target.closest('[class*="emojiItem_"]')
            || target.closest('[class*="emojiButton_"]')
            || target.closest('[id*="message-actions-add-reaction-"]');
            const isContextQuick  = target.closest('[id^="message-quickreact-"]')
            || target.closest('[class*="customItem_"]');
            const isContextPopout = target.closest('[class*="emojiPicker_"]')
            || target.closest('[class*="emojiGrid_"]');
            const isHoverBarItem  = target.closest('[class*="buttons_"]') && target.closest('[class*="button_"]');
            const isSubmenuItem   = target.closest('[class*="label_c1e9c4"]') || target.closest('[class*="label_"]');

            if (!isReactionBtn && !isPickerItem && !isContextQuick && !isContextPopout && !isHoverBarItem && !isSubmenuItem) return;

            let messageId = null;
            let channelId = null;

            const messageElement = target.closest('[class*="message_"]');
            if (messageElement)
            {

                const fiber = BdApi.ReactUtils.getInternalInstance(messageElement);
                let current = fiber;
                while (current)
                {

                    const props = current.pendingProps || current.memoizedProps;
                    if (props?.message)
                    {

                        messageId = props.message.id;
                        channelId = props.message.channel_id;
                        break;
                    }

                    current = current.return;
                }
            }

            if (!messageId && this._lastMessageContext)
            {

                messageId = this._lastMessageContext.messageId;
                channelId = this._lastMessageContext.channelId;
            }

            if (!messageId || !channelId) return;

            let emoji = null;
            const fiberRoot = isReactionBtn || isPickerItem || isContextQuick || isContextPopout || isHoverBarItem || target;
            const clickedFiber = BdApi.ReactUtils.getInternalInstance(fiberRoot);

            if (clickedFiber)
            {

                let curr = clickedFiber;
                let fdepth = 0;
                while (curr && fdepth < 40) {
                    const p = curr.pendingProps || curr.memoizedProps;

                    if (p?.emoji)     { emoji = p.emoji;     break; }
                    if (p?.emojiData) { emoji = p.emojiData; break; }
                    if (p?.colors && p?.name) { emoji = p; break; }
                    if (p?.children?.props?.emoji) { emoji = p.children.props.emoji; break; }

                    curr = curr.return;
                    fdepth++;
                }

                if (!emoji)
                {

                    let child = clickedFiber.child;
                    let cdepth = 0;
                    while (child && cdepth < 20)
                    {

                        const p = child.pendingProps || child.memoizedProps;
                        if (p?.emoji)     { emoji = p.emoji;     break; }
                        if (p?.emojiData) { emoji = p.emojiData; break; }
                        child = child.child || child.sibling;
                        cdepth++;
                    }
                }
            }

            let emojiString = "";

            if (emoji)
            {

                emojiString = (emoji.id && emoji.id !== "") ? `${emoji.name}:${emoji.id}` : emoji.name;
            } else
            {

                let rawText = target.getAttribute('aria-label') || target.getAttribute('alt') || target.getAttribute('data-name') || target.textContent || "";

                if (rawText.includes("with "))
                {

                    rawText = rawText.split("with ").pop();
                }
                if (rawText.includes("remove "))
                {

                    rawText = rawText.split("remove ").pop();
                }

                const cleanName = rawText.replace(/:/g, "").trim();
                if (cleanName)
                {

                    emojiString = cleanName;
                }
            }

            if (!emojiString)
            {

                console.warn("[SRS] Could not resolve emoji definitions.");
                return;
            }

            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();

            let token = null;
            try {

                const wpChunk = window.webpackChunkdiscord_app.push([[Math.random()], {}, (req) => req]);
                const modules = Object.values(wpChunk.c).map(x => x.exports).filter(x => x);

                for (const mod of modules)
                {

                    const isValidAuthStore = (m) => {
                        return m?.getToken &&
                        (m.getId || m.getSessionId || m.getFingerprint) &&
                        !m.getLocale &&
                        !m.getLanguages;
                    };

                    if (isValidAuthStore(mod?.default))
                    {

                        token = mod.default.getToken();
                        if (token) break;
                    }

                    if (isValidAuthStore(mod?.Z))
                    {

                        token = mod.Z.getToken();
                        if (token) break;
                    }

                    if (isValidAuthStore(mod))
                    {

                        token = mod.getToken();
                        if (token) break;
                    }
                }
            } catch (e)
            {

                console.error("[SRS] Strict token extraction failed:", e);
            }

            if (!token)
            {

                console.error("[SRS] Token extraction aborted. Unable to authenticate request safely.");
                return;
            }

            this.isThrottled = true;
            setTimeout(() => { this.isThrottled = false; }, 2000);

            console.log("[SRS] Cooldown engaged. Dispatching network request for:", emojiString);

            window.top.fetch(`https://discord.com/api/v9/channels/${channelId}/messages/${messageId}/reactions/${encodeURIComponent(emojiString)}/@me?location=Message&burst=true`, {
                method: "PUT",
                headers: {
                    "Authorization": token,
                    "Content-Type": "application/json"
                }
            }).then(res => {
                if (res.ok || res.status === 204) {
                    console.log("[SRS] Super reaction sent natively!");
                } else {
                    res.json().then(d => console.error("[SRS] API rejected request:", d)).catch(() => {});
                }
            }).catch(err => console.error("[SRS] Native HTTP pipeline error:", err));
        };

        window.addEventListener("contextmenu", this.contextHandler, { capture: true });
        window.addEventListener("mousedown",   this.clickHandler,   { capture: true, passive: false });
    }

    stop()
    {

        window.removeEventListener("contextmenu", this.contextHandler, { capture: true });
        window.removeEventListener("mousedown",   this.clickHandler,   { capture: true, passive: false });
    }
}
