// ArtVu for ViSiON/3. Optional arguments are file area tags.
(function () {
    "use strict";
    var login = v3.args[0] === "--login";
    var con = v3.console, files = v3.file;
    var W = Math.min(300, con.width || 80), H = Math.min(120, con.height || 25);
    var w = W - 1, page = H - 4;
    var reset = "\x1b[0;37;40m", frame = "", notice = "";
    var theme = {}, path = "artvu-theme.json";
    try {
        if (v3.fs.exists(path)) theme = JSON.parse(v3.fs.read(path)) || {};
    } catch (err) {
        notice = "Cannot read artvu-theme.json. Using defaults.";
    }
    var choices = [theme], choice = 0;
    if (Array.isArray(theme.alternates)) {
        choices = choices.concat(theme.alternates.filter(function (t) {
            return t && typeof t === "object";
        }));
    }
    var normal, dim, cyan, bright, bar, parent, grey, foot, metaColor, link, brand, font;
    function applyTheme() {
        theme = choices[choice];
        // Use an alternate font for chrome only. SGR 0 restores the primary
        // rendition for the art and for the BBS when the door returns.
        if (font) con.write(reset + "\x1b[4;0 D");
        font = "";
        if (v3.session.terminal.TERM_FONT_SELECT === "1" &&
            Number.isInteger(theme.font) && theme.font >= 0 && theme.font <= 255) {
            font = "\x1b[14m";
        }
        function color(key, fallback) {
            var value = (theme.colors || {})[key];
            return "\x1b[" + (typeof value === "string" && /^[0-9;]{1,40}$/.test(value) ? value : fallback) + "m" + font;
        }
        normal = color("text", "0;37;40");
        dim = color("muted", "0;90;40");
        cyan = color("accent", "1;36;40");
        bright = color("label", "1;36;46");
        bar = color("active", "0;30;46");
        parent = color("parent", "0;30;47");
        grey = color("banner", "0;30;47");
        foot = color("footer", "0;30;46");
        metaColor = color("metadata", "0;30;46");
        link = color("connector", "0;36;40");
        brand = typeof theme.title === "string" ? clean(theme.title) : "ArtVu Gallery v1.0";

        if (font) con.write("\x1b[4;" + theme.font + " D");
    }

    // One-row UTF-8 ANSI templates. Expand tokens only in literal text so
    // untrusted ZIP names cannot inject SGR or cursor commands.
    function template(art, base, values, width) {
        var out = base, left = width;
        art.slice(0, 4096).split(/(\x1b\[[0-9;]{0,40}m)/).forEach(function (part, i) {
            if (i % 2) { out += part + font; return; }
            var text = clean(part).replace(/\{(title|name|help)\}/g, function (_, k) {
                return clean(values[k]);
            }).slice(0, left);
            out += text;
            left -= text.length;
        });
        return out + base + " ".repeat(left);
    }
    function footerLine(text, width) {
        if (typeof theme.footerArt === "string" && theme.footerArt) {
            return template(theme.footerArt, foot, {help: text}, width);
        }
        return foot + fit(" ".repeat(Math.max(1, Math.floor((width - text.length) / 2))) + text, width);
    }

    function clean(s) {
        return String(s || "").replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
    }
    function fit(s, n) {
        s = clean(s);
        if (s.length > n && n >= 4) return s.slice(0, n - 3) + "...";
        return s.slice(0, n).padEnd(n);
    }
    function at(y, x, s) {
        frame += "\x1b[" + y + ";" + x + "H" + s;
    }
    function flush() {
        con.write(frame + reset);
        frame = "";
    }
    function banner(name) {
        frame = reset + "\x1b[2J";
        if (typeof theme.headerArt === "string" && theme.headerArt) {
            at(1, 1, template(theme.headerArt, grey, {title: brand, name: name}, w));
            return;
        }
        var right = clean(name).slice(0, Math.floor((w - 8) / 2));
        var title = fit(" " + brand, w - 8 - right.length);
        at(1, 1, "\x1b[0;36;47m█\x1b[1;36m█\x1b[1;37m█" + grey +
            title.replace("v1.0", "\x1b[1;37mv1.0" + grey) + " " + right +
            " \x1b[1;37;47m█\x1b[1;36m█\x1b[0;36m█");
    }
    function footer(s) {
        at(H, 1, notice || s.startsWith("Filter: ") ? foot + fit(" " + (notice || s), w) : footerLine(s, w));
        notice = "";
        flush();
    }
    function key(ms) {
        var k = ms ? con.readkey(ms) : con.readkey();
        if (!v3.session.online || (!ms && !k)) return "ESC";
        return k.toUpperCase();
    }
    function back(k) { return k === "ESC" || k === "Q"; }
    function clamp(i, max) { return Math.max(0, Math.min(i, max)); }
    function move(i, k, n, step) {
        if (k === "HOME") return 0;
        if (k === "END") return Math.max(0, n - 1);
        var delta = {UP: -1, DOWN: 1, PGUP: -step, PGDN: step};
        return clamp(i + (delta[k] || 0), n - 1);
    }
    function scroll(top, i) { return Math.max(i - page + 1, Math.min(i, top)); }
    function prompt(old) {
        var s = old;
        while (v3.session.online) {
            footer("Filter: " + s.slice(10 - w) + "_");
            var k = con.readkey();
            if (!k || k === "ESC") return old;
            if (k === "\r") return s;
            if (k === "\x08" || k === "\x7f") s = s.slice(0, -1);
            else if (k.length === 1 && k >= " " && s.length < 60) s += k;
        }
        return old;
    }
    function panel(title, lines, name) {
        var width = Math.min(68, w - 3), x = Math.floor((W - width) / 2) + 1;
        var body = [], top = 0;
        lines.forEach(function (line) {
            var text = clean(line);
            do {
                body.push(text.slice(0, width - 2));
                text = text.slice(width - 2);
            } while (text);
        });
        var size = Math.min(H - 5, body.length), y = Math.floor((H - size) / 2);
        while (v3.session.online) {
            banner(name);
            at(y, x, bar + fit(" " + title, width));
            for (var i = 0; i < size; i++) {
                var line = body[top + i], split = line.indexOf(": ");
                at(y + i + 1, x, cyan + "│" + (split < 0 ? normal + fit(line, width - 2) :
                    line.slice(0, split + 2) + normal + fit(line.slice(split + 2), width - 4 - split)) + cyan + "│");
            }
            at(y + size + 1, x, cyan + "└" + "─".repeat(width - 2) + "┘");
            footer("Arrows Scroll   PgUp/PgDn Page   Q/ESC Back");
            var k = key();
            if (back(k) || k === "\r" || k === "?") return;
            top = move(top, k, body.length - size + 1, size);
        }
    }

    // readMember maps high bytes to Unicode. Recover binary SAUCE fields
    // without applying that conversion to the visible strings.
    var high = "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»" +
        "░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀" +
        "αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0";
    function sauce(text) {
        var s = v3.ansi.sauce(text);
        if (!s) return {};
        var tail = text.slice(-128);
        function byte(i) {
            var n = tail.charCodeAt(i);
            return n < 128 ? n : 128 + high.indexOf(tail[i]);
        }
        s.date = tail.slice(82, 90).trim().replace(/^(\d{4})(\d\d)(\d\d)$/, "$2/$3/$1");
        s.type = byte(94);
        s.fileType = byte(95);
        if (s.type === 1) {
            s.cols = byte(96) + 256 * byte(97);
            s.rows = byte(98) + 256 * byte(99);
        }
        s.comments = byte(104);
        s.flags = byte(105);
        s.font = tail.slice(106).split("\0")[0].trim();
        return s;
    }
    function details(name, text, s, width, height, ice) {
        var lines = ["Rendered: " + width + " x " + height, "iCE display: " + (ice ? "On" : "Off")];
        if (!s.title && s.type === undefined) lines.push("No SAUCE record");
        else {
            lines.push("Title: " + (s.title || "-"), "Artist: " + (s.author || "-"),
                "Group: " + (s.group || "-"), "Date: " + (s.date || "-"),
                "SAUCE size: " + (s.cols || "-") + " x " + (s.rows || "-"),
                "Data / file type: " + s.type + " / " + s.fileType, "Flags: " + s.flags,
                "Font: " + (s.font || "-"), "Comments: ");
            var end = text.length - 128, count = s.comments;
            var start = end - count * 64;
            if (start >= 5 && text.slice(start - 5, start) === "COMNT") {
                for (var i = start; i < end; i += 64) lines.push(text.slice(i, i + 64).trimEnd());
            } else lines.push("-");
        }
        panel("SAUCE DETAILS", lines, name);
    }

    // The native renderer emits a full reset-based SGR at each style change.
    // Carry the last one across the left edge, counting only visible cells.
    function style(seq, ice) {
        if (!/;5(;|m)/.test(seq) || /;(38|48);/.test(seq)) return seq;
        seq = seq.replace(";5", "");
        if (!ice || /;10[0-7]m/.test(seq)) return seq;
        return /;4[0-7]m/.test(seq) ? seq.replace(/;4(\d)m$/, ";10$1m") : seq.slice(0, -1) + ";100m";
    }
    function windowRow(row, left, ice) {
        var re = /\x1b\[[0-9;]*m|[^\x1b]+/g, m, col = 0, color = reset, out = "";
        while (col < left + W && (m = re.exec(row))) {
            var run = m[0];
            if (run[0] === "\x1b") color = style(run, ice);
            else {
                if (col + run.length > left) {
                    out += color + run.slice(Math.max(0, left - col), left + W - col);
                }
                col += run.length;
            }
        }
        return out + reset;
    }
    function header(name, s) {
        banner(name);
        var inner = w - 4, a = Math.floor(inner * .46), b = Math.floor(inner * .37);
        function field(label, value, n) {
            return bright + label + metaColor + fit(value || "-", n - label.length);
        }
        at(2, 3, cyan + "▄".repeat(inner));
        for (var i = 0; i < 2; i++) {
            var line = field(i ? "  Artist: " : "   Title: ", i ? s.author : s.title, W < 60 ? inner : a);
            if (W >= 60) line += field(i ? " Date: " : "Group: ", i ? s.date : s.group, b) +
                field(i ? "Rows: " : "Cols: ", i ? s.rows : s.cols, inner - a - b);
            at(3 + i, 2, cyan + "█" + line + cyan + "█");
        }
        at(5, 3, cyan + "▀".repeat(inner));
    }
    function viewer(name, text, s) {
        var width = Math.min(255, s.cols || 80), rows, x = 0, y = 0, head = 5;
        var ice = !!(s.flags & 1), auto = false, delay = 150;
        function render() {
            rows = v3.ansi.render(text, {width: width, rows: 4000});
            x = y = 0;
        }
        render();
        while (v3.session.online) {
            var vh = H - head - 1, bottom = Math.max(0, rows.length - vh);
            x = clamp(x, width - W);
            y = clamp(y, bottom);
            if (y === bottom) auto = false;
            if (head) header(name, s);
            else frame = reset + "\x1b[2J";
            for (var i = 0; i < vh && i + y < rows.length; i++) {
                at(head + 1 + i, 1, windowRow(rows[y + i], x, ice));
            }
            var status = Math.min(100, Math.floor(100 * (y + vh) / (rows.length || 1))) + "% ";
            if (width > W) {
                var track = Math.min(16, Math.floor(w / 4)), thumb = Math.max(1, Math.floor(track * W / width));
                var pos = Math.floor((track - thumb) * x / (width - W));
                status = "«" + "▒".repeat(pos) + "█".repeat(thumb) + "▒".repeat(track - pos - thumb) + "» " + status;
            }
            var help = w - status.length >= 34 ? " I SAUCE  H Header  ? Help  ESC Back" : " I H ? Q";
            at(H, 1, footerLine(help.trim(), w - status.length) + foot + status);
            flush();
            var k = key(auto ? delay : 0);
            if (back(k)) return;
            if (!k) y++;
            if (k === "LEFT") x--;
            if (k === "RIGHT") x++;
            if (k === "[" || k === "HOME") x = 0;
            if (k === "]") x = width - W;
            y = move(y, k, bottom + 1, vh);
            if (k === "H") head = 5 - head;
            if (k === "C") ice = !ice;
            if (k === " ") auto = !auto;
            if (k === "+") delay = Math.min(2000, delay + 25);
            if (k === "-") delay = Math.max(25, delay - 25);
            if (k === "8" || k === "3" || k === "6") {
                width = {"8": 80, "3": 132, "6": 160}[k];
                render();
            }
            if (k === "I") details(name, text, s, width, rows.length, ice);
            if (k === "?") panel("VIEWER HELP", [
                "Arrows: Pan across artwork", "PgUp/PgDn: Scroll one page", "Home/End: Origin / bottom",
                "[ / ]: Far left / right", "I: SAUCE details and comments", "H: Toggle header",
                "8 / 3 / 6: Render at 80 / 132 / 160 columns", "C: Toggle iCE bright backgrounds",
                "Space: Start / stop autoscroll", "+ / -: Slower / faster", "Q / ESC: Back to files"
            ], name);
        }
    }

    function byName(a, b) {
        var x = a.name.toLowerCase(), y = b.name.toLowerCase();
        return x < y ? -1 : x > y ? 1 : 0;
    }
    function tag(pack) {
        if (files.isMarked(pack.id, pack.name)) {
            notice = files.unmark(pack.id, pack.name) ? "Removed from download queue" : "Cannot untag this pack";
        } else notice = files.mark(pack.id, pack.name) ? "Tagged for download" : "Cannot tag this pack";
    }
    function members(pack) {
        var list = files.members(pack.id, pack.name);
        if (!list) return null;
        return list.filter(function (e) {
            return !e.isDir && e.readable && e.size <= 4194304 &&
                /\.(ans|ansi|asc|txt|nfo|diz|mem|lit|ice)$/i.test(e.name);
        }).sort(byName);
    }
    function columns(name, artist, group, cols) {
        var n = w - 4, meta = n >= 62 ? Math.min(21, Math.floor((n - 6) / 3)) : 0;
        return fit(name, n - 6 - 2 * meta) +
            (meta ? " " + fit(artist, meta - 1) + " " + fit(group, meta - 1) : "") +
            " " + String(cols).padStart(5);
    }
    function contents(pack) {
        var list, shown, sel, top, filter = "";
        function read(e) { return files.readMember(pack.id, pack.name, e.name); }
        function info(e) {
            if (!e.info) {
                var data = read(e);
                e.info = data === null ? {} : sauce(data);
            }
            return e.info;
        }
        function apply() {
            sel = top = 0;
            if (!filter) { shown = list; return; }
            var needle = filter.toLowerCase();
            shown = list.filter(function (e) {
                var s = info(e);
                return [e.name, s.title, s.author, s.group].join(" ").toLowerCase().indexOf(needle) >= 0;
            });
        }
        while (v3.session.online) {
            if (!list) {
                list = members(pack);
                if (!list || !list.length) {
                    notice = list ? "No supported readable artwork in this ZIP" : "ZIP unavailable or download access denied";
                    return;
                }
                apply();
            }
            banner(pack.name);
            at(2, 3, dim + fit(pack.name + (filter ? " | Filter: " + filter : ""), w - 4));
            at(3, 3, normal + columns("FILENAME", "ARTIST", "GROUP", "COLS"));
            top = scroll(top, sel);
            for (var i = top; i < Math.min(shown.length, top + page); i++) {
                var e = shown[i], s = info(e);
                at(4 + i - top, 3, (sel === i ? bar : dim) +
                    columns(e.name, s.author || "-", s.group || "-", s.cols || "-"));
            }
            footer(shown.length ? "Arrows Move. Enter Views. / Filter. T Tag. ? Help. Q/ESC Back." : "No matches. / Filter. Q/ESC Back.");
            var k = key();
            if (back(k) || k === "LEFT") return;
            if (k === "R") list = null;
            if (k === "T") tag(pack);
            if (k === "/") { filter = prompt(filter); apply(); }
            if (k === "?") panel("PACK CONTENTS HELP", [
                "Up/Down: Select a file", "PgUp/PgDn: Select a page", "Home/End: First / last file",
                "Enter: View artwork", "/: Filter filename, title, artist or group",
                "COLS: Width from SAUCE", "T: Toggle pack download tag", "R: Refresh", "Left or Q/ESC: Back"
            ], pack.name);
            if (k === "\r" && shown[sel]) {
                var entry = shown[sel], text = read(entry);
                if (text === null) notice = "Cannot read this file";
                else viewer(entry.name, text, sauce(text));
            }
            sel = move(sel, k, shown.length, page);
        }
    }
    function catalog() {
        var groups = [], tags = v3.args.slice(login ? 1 : 0).map(function (s) { return s.toUpperCase(); });
        files.areas().forEach(function (area) {
            if (tags.length && tags.indexOf(area.tag.toUpperCase()) < 0) return;
            var year = (area.tag + " " + area.name).match(/(?:^|\D)((?:19|20)\d\d)(?!\d)/);
            var group = {name: year ? year[1] : area.name || area.tag, tag: area.tag, year: !!year, packs: []};
            files.list(area.id).forEach(function (file) {
                if (/\.zip$/i.test(file.filename)) {
                    group.packs.push({id: area.id, name: file.filename, added: file.uploadedAt, area: group.name, tag: group.tag});
                }
            });
            if (group.packs.length) {
                group.packs.sort(byName);
                groups.push(group);
            }
        });
        // Keep areas distinct when more than one carries the same year.
        var counts = Object.create(null);
        groups.forEach(function (g) { counts[g.name] = (counts[g.name] || 0) + 1; });
        groups.forEach(function (g) {
            if (counts[g.name] > 1) { g.name += " " + g.tag; g.year = false; }
        });
        return groups.sort(byName);
    }
    function counted(name, count, n) {
        return n < 14 ? fit(name, n) : fit(name, n - 7) + " " + fit(String(count), 6);
    }
    function connector(x, a, b) {
        var line = link;
        if (a === b) { at(a, x, line + "───"); return; }
        at(a, x, line + (a < b ? "─┐" : "─┘"));
        at(b, x + 1, line + (a < b ? "└─" : "┌─"));
        for (var i = Math.min(a, b) + 1; i < Math.max(a, b); i++) at(i, x + 1, line + "│");
    }
    // The login door shares this script and its normal viewer. A regular
    // launch never looks up login dates or reads files for the greeting.
    function number(n) {
        return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }
    function credits(pack, notes) {
        var entries = members(pack) || [], artists = [], groups = [];
        if (!entries.length) return "";
        var note = notes[pack.tag + "/" + pack.name] || {};
        function add(list, name) {
            name = clean(name).trim();
            if (name && !/^(-+|unknown|n\/a|none)$/i.test(name) &&
                !list.some(function (s) { return s.toLowerCase() === name.toLowerCase(); })) list.push(name);
        }
        if (typeof note.group === "string") add(groups, note.group);
        if (Array.isArray(note.artists)) note.artists.slice(0, 2).forEach(function (artist) {
            if (typeof artist === "string") add(artists, artist);
        });
        // Keep login work bounded even when thousands of packs were added.
        var reads = 0;
        for (var i = 0; i < entries.length && reads < 8 && !(groups.length && artists.length >= 2); i++) {
            var entry = entries[i];
            if (entry.size > 524288 || /\.(diz|nfo)$/i.test(entry.name)) continue;
            reads++;
            var text = files.readMember(pack.id, pack.name, entry.name);
            var s = text && v3.ansi.sauce(text);
            if (!s) continue;
            if (!note.group) add(groups, s.group);
            add(artists, s.author);
        }
        var line = groups.length ? "From " + groups.slice(0, 2).join(" and ") : "";
        if (artists.length) line += (line ? ", with art by " : "Art by ") + artists.slice(0, 2).join(" and ");
        return line ? line + "." : "";
    }
    function welcome() {
        var caller = v3.users.getByID(v3.session.user.id);
        if (!caller || typeof caller.previousLogin !== "number") return null;
        // Claim a sysop-requested preview once, even with concurrent logins.
        // Only the login door reaches this point. Never modify the user record.
        var marker = "artvu-preview-" + caller.id + ".once";
        var preview = v3.fs.exists(marker) && v3.fs.delete(marker);
        var recent = [];
        catalog().forEach(function (group) {
            group.packs.forEach(function (pack) {
                if (preview || pack.added > caller.previousLogin) recent.push(pack);
            });
        });
        if (!recent.length) return null;
        recent.sort(function (a, b) { return b.added - a.added || byName(a, b); });
        var shown = Math.min(3, recent.length, Math.max(1, Math.floor((H - 6) / 2)));
        var extra = recent.length - shown, first = !preview && !caller.previousLogin;
        var handle = clean(caller.handle).trim();
        var notes = {};
        try {
            if (v3.fs.exists("artvu-credits.json")) notes = JSON.parse(v3.fs.read("artvu-credits.json")) || {};
        } catch (err) { /* Optional sysop credits. */ }
        applyTheme();
        banner("");
        at(3, 2, normal + fit((first ? "Welcome" : "Welcome back") + (handle ? ", " + handle : "") + "!", w - 2));
        var intro = first ? "If you're into ANSI, here's a taste of what's up in ArtVu." :
            recent.length === 1 ? "1 new art pack has been added since your last visit." :
            number(recent.length) + " new art packs have been added since your last visit.";
        if (w < intro.length + 2) intro = number(recent.length) + (first ? " in ArtVu" : " new in ArtVu");
        at(4, 2, normal + fit(intro, w - 2));
        for (var i = 0; i < shown; i++) {
            var p = recent[i], credit = "";
            try { credit = credits(p, notes); } catch (err) { /* Missing metadata never blocks login. */ }
            at(5 + i * 2, 3, cyan + fit(p.name + "  (" + p.area + ")", w - 3));
            if (credit) at(6 + i * 2, 5, normal + fit(credit, w - 5));
        }
        if (extra) {
            var more = "and " + number(extra) + " more";
            var suffix = first ? " in the gallery." : " since your last login.";
            at(5 + shown * 2, 2, normal + fit(more + (more.length + suffix.length <= w - 2 ? suffix : ""), w - 2));
        }
        var promptText = w >= 36 ? "[A] Open ArtVu   [Enter] Keep going" :
            w >= 28 ? "[A] ArtVu  [Enter] Continue" : "A ArtVu  Enter Go";
        at(Math.min(H, 7 + shown * 2), 1, foot + fit(" " + promptText, w));
        flush();
        var answer = key();
        con.write("\r\n");
        return answer === "A" || answer === "Y" ? recent[0] : null;
    }
    function gallery(start) {
        var groups, packs, right, left, sel, lt, rt, filter, years;
        function select() {
            sel = rt = 0;
            packs = groups[left].packs.filter(function (p) {
                return p.name.toLowerCase().indexOf(filter.toLowerCase()) >= 0;
            });
        }
        while (v3.session.online) {
            if (!groups) {
                groups = catalog();
                if (!groups.length) {
                    banner("");
                    at(3, 2, normal + fit("No ZIP packs in accessible file areas.", w - 2));
                    footer("R Refresh. Q/ESC Exit.");
                    if (key() !== "R") return;
                    groups = null;
                    continue;
                }
                years = groups.every(function (g) { return g.year; });
                left = lt = 0;
                filter = "";
                right = false;
                if (start) {
                    var index = groups.findIndex(function (g) { return g.packs[0].id === start.id; });
                    if (index >= 0) { left = index; right = true; }
                }
                select();
                if (start) {
                    sel = Math.max(0, packs.findIndex(function (p) { return p.name === start.name; }));
                    start = null;
                }
            }
            var a = Math.max(6, Math.min(years ? 26 : 40, Math.floor((W - 7) * (years ? .25 : .4))));
            var b = w - a - 5;
            banner("");
            if (filter) at(2, 3, dim + fit("Filter: " + filter, w - 3));
            at(3, 3, normal + counted(years ? " YEAR" : " AREA", "PACKS", a));
            at(3, a + 6, normal + counted("NAME", "FILES", b));
            lt = scroll(lt, left);
            rt = scroll(rt, sel);
            for (var i = 0; i < page; i++) {
                var g = groups[lt + i], pack = packs[rt + i];
                if (g) at(i + 4, 3, (lt + i !== left ? dim : right ? parent : bar) +
                    counted(" " + g.name, g.packs.length, a));
                if (pack) {
                    if (b >= 14 && pack.count === undefined) {
                        var entries = members(pack);
                        pack.count = entries ? entries.length : "-";
                    }
                    at(i + 4, a + 6, (right && rt + i === sel ? bar : dim) +
                        counted(pack.name, pack.count, b));
                }
            }
            if (right && packs.length) connector(a + 3, left - lt + 4, sel - rt + 4);
            var hints = choices.length > 1 ? "D Theme. " : "";
            footer(hints + (packs.length ? "Arrows Move. Enter Selects. / Filter. T Tag. ? Help. Q/ESC Exit." : "No matches. / Filter. Q/ESC Exit."));
            var k = key();
            if (back(k)) return;
            if (k === "D" && choices.length > 1) {
                choice = (choice + 1) % choices.length;
                applyTheme();
                notice = "Theme: " + (theme.name || brand);
            }
            if (k === "R") { groups = null; continue; }
            if (k === "LEFT") right = false;
            if (k === "RIGHT" || k === "\r" && !right) right = true;
            else if (k === "\r" && packs[sel]) contents(packs[sel]);
            if (k === "T" && right && packs[sel]) tag(packs[sel]);
            if (k === "/") { filter = prompt(filter); right = true; select(); }
            if (k === "?") panel("GALLERY HELP", [
                "Up/Down: Move the active lightbar", "Left/Right: Switch columns",
                "PgUp/PgDn: Select a page", "Home/End: First / last entry",
                "Enter: Choose an area, then open a pack", "/: Filter this area's packs",
                "D: Cycle installed themes", "T: Toggle selected pack in download queue", "R: Refresh areas and packs", "Q / ESC: Exit ArtVu"
            ], "");
            if (right) sel = move(sel, k, packs.length, page);
            else {
                var next = move(left, k, groups.length, page);
                if (next !== left) { left = next; filter = ""; select(); }
            }
        }
    }

    if (W < 20 || H < 8) {
        if (login) return;
        con.writeln("ArtVu needs 20x8.");
        con.pause();
        return;
    }
    var start = login ? welcome() : null;
    if (!login) applyTheme();
    if (login && !start) {
        if (font) con.write(reset + "\x1b[4;0 D");
        return;
    }
    con.write("\x1b[?25l\x1b[?7l");
    try { gallery(start); }
    finally { con.write(reset + (font ? "\x1b[4;0 D" : "") + "\x1b[?7h\x1b[?25h\x1b[2J\x1b[H"); }
})();
