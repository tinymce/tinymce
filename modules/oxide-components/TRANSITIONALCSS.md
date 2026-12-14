# Converting a Legacy Component to the Transitional Stage

This guide outlines the steps required to migrate a **Legacy** Oxide component (styled entirely with LESS) into the **Transitional** stage, where modern CSS features are introduced alongside existing LESS code under a feature flag. This incremental migration ensures backward compatibility while laying the foundation for future **Modern CSS** components.


## Global setup

Before converting individual components, several global configurations must be in place:

1. The `@custom-properties-enabled`  feature flag was introduced in [feature-flags.less](https://github.com/tinymce/tinymce/blob/main/modules/oxide/src/less/theme/globals/feature-flags.less).
2. The global CSS Custom Properties are in three files in `src/less/theme/globals/`:
    - [global-custom-properties.less](https://github.com/tinymce/tinymce/blob/main/modules/oxide/src/less/theme/globals/global-custom-properties.less): the design tokens, shared by the UI and content UI.
    - [global-custom-properties-ui.less](https://github.com/tinymce/tinymce/blob/main/modules/oxide/src/less/theme/globals/global-custom-properties-ui.less): the UI's own globals, including every one that uses `light-dark()`.
    - [global-custom-properties-content-ui.less](https://github.com/tinymce/tinymce/blob/main/modules/oxide/src/less/theme/globals/global-custom-properties-content-ui.less): content UI's own globals (see [Content UI](#content-ui)).


## Skins and the feature flag

**Flag disabled** (`@custom-properties-enabled: false`, the default) is what customers use today. Every skin built on Oxide's LESS variables must keep working exactly as before:

- the Oxide skins in `editor/modules/oxide/src/less/skins/ui` (`default`, `dark`, `tinymce-5`, `tinymce-5-dark`),
- the premium skins in `ui/oxide-premium-skins` (`bootstrap`, `fluent`, `material-classic`, …), which import the `tinymce-5` skin and override LESS variables on top of it,
- integrators' own skins, which may override any LESS variable with any valid value, including a unitless `0`.

**Flag enabled**: skins will be built with CSS Custom Properties. Which properties will form the public skinning API is not decided yet, so for now every Custom Property is `--tox-private-*`, and the `tinymce-5` and premium skins' LESS overrides don't have to be reproduced as Custom Properties.

This leads to two rules for every conversion:

- **LESS variables are public API.** Never remove, rename or redefine a LESS variable, and keep every `var()` fallback driven by the LESS variables the declaration used before.
- **Declarations may change, results may not.** The compiled CSS doesn't have to stay identical, but with the flag off it must compute the same values as before in every skin, and with the flag on it must compute the same values as with the flag off.


## Step-by-Step: Converting to the Transitional Stage

Here are the steps you need to take to convert a legacy component to a transitional one:

    
1. **Guard CSS Custom Properties with the Feature Flag**\
Use the `@custom-properties-enabled` flag to define Custom Properties only when enabled.  Example:

    ```less
    .tox-button when (@custom-properties-enabled = true) {
      --tox-private-btn-padding: 4px;
    }
    ```

2. **Prefix New CSS Custom Properties with `tox-private`**\
Use the `tox-private` prefix for all new CSS Custom Properties.
    
    > Why?
    This clearly signals internal, non-public usage. These variables can safely change during the migration process without affecting customers. We must retain the flexibility to revisit and adjust CSS Custom Properties without risking breaking changes for customers. Later, CSS Custom Properties will form a skinning API and we will remove the `private` prefix.
    > 
    
3. **Use Custom Properties with Fallbacks**\
Always provide a fallback to the existing LESS variable for backward compatibility. You can also fallback to a fixed value. **Remember, CSS Custom Properties will not be defined when the feature flag is disabled so they always need a fallback value.**
    
    ```less
    .tox-button {
      padding: var(--tox-private-btn-padding, @btn-padding); // fallback to a component LESS variable
      border-radius: var(--tox-private-btn-border-radius, @control-border-radius); // fallback to a global LESS variable
      height: var(--tox-private-control-height, 36px); // fallback to a fixed value
    }
    ```

    **Fall back to the same LESS variable the declaration used before, including composite ones.** If a rule was `padding: @dialog-header-padding`, declare a Custom Property for the whole value and keep the composite variable as the fallback:

    ```less
    .tox-dialog when (@custom-properties-enabled = true) {
      --tox-private-dialog-header-padding: var(--tox-private-pad-sm) var(--tox-private-pad-md) 0 var(--tox-private-pad-md);
    }

    .tox-dialog__header {
      padding: var(--tox-private-dialog-header-padding, @dialog-header-padding); // ✅
      // padding: var(--tox-private-pad-sm, @pad-sm) var(--tox-private-pad-md, @pad-md) 0 var(--tox-private-pad-md, @pad-md); ❌ ignores skins that override @dialog-header-padding
    }
    ```

    **Never use a CSS-wide keyword (`initial`, `inherit`, `unset`, `revert`) as a Custom Property value.** `--x: initial` makes the property invalid, so every `var(--x, …)` silently uses its fallback. Use the computed equivalent instead, e.g. `none` for `text-transform: initial`.

4. **Keep Calculations Valid for Every Skin**\
A unitless `0` is a valid length on its own, but not inside `calc()`: `calc(0 + 1px)` and `calc(36px - 0 * 2)` are invalid, and the browser drops the whole declaration. The `tinymce-5` skin sets several LESS variables to `0`, and integrators can too. So when LESS math on a **length** moves into CSS, give the computed value its own Custom Property and keep the original LESS expression as the whole fallback. LESS evaluates math and functions inside a `var()` fallback, so the flag-off output stays a plain value:

    ```less
    .tox-toolbar when (@custom-properties-enabled = true) {
      --tox-private-toolbar-separator-margin-top: calc(var(--tox-private-toolbar-separator-distance) - 1px);
    }

    .tox-toolbar {
      margin-top: var(--tox-private-toolbar-separator-margin-top, @toolbar-separator-distance - 1px); // ✅ LESS outputs -1px
      // margin-top: calc(var(--tox-private-toolbar-separator-distance, @toolbar-separator-distance) - 1px); ❌ calc(0 - 1px) when the variable is 0
    }
    ```

    Values that always carry a unit, such as times, are safe to calculate inline: `calc(var(--tox-private-pop-transition-time, @pop-transition-time) / 2)`.

5. **Declare Custom Properties on the Component Root**\
Declare a component's Custom Properties on its root element, so every element inside the component inherits them. Check the real markup in the TypeScript (or the plugin's source), not just the class names:
    - a component can be rendered in more than one place (`.tox-mbtn` is used in the menubar, but also in the Tree dialog);
    - a block can sit inside another block (`.tox-comment-thread` is inside `.tox-comment`, `.tox-comment__date` is inside `.tox-user`);
    - when a component's root elements don't share a class, list them all: `.tox-tbtn, .tox-split-button, .tox-number-input { … }`.

    Custom Properties that reference other Custom Properties are resolved on each element. A more specific rule on the same element can override an input (e.g. an offset), and every Custom Property derived from it is recomputed there.


6. **Use Global Custom Properties Where Needed**\
Prefer using a **global** CSS Custom Property instead of duplicating it locally. Component CSS Custom Properties should be created intentionally - when we want to introduce new API for skinning particular component style.\
You can reference a global variable directly, but remember to also include a fallback. Note, global CSS Custom Properties also come with the `tox-private` prefix for now:
    
    ```less
    color: var(--tox-private-text-color, @text-color);
    ```

    Name component Custom Properties `--tox-private-<component>-[<state>-]<property>`, after the component's class.

7. **Promote Shared Variables to Global Scope**\
If a LESS variable is reused across multiple components, its corresponding CSS Custom Property should be made global. Component variables should not be cross-referenced in other components: that hides the fact that changing one value changes several components.
    - Name a global after the role it plays, not after one of the components using it (`--tox-private-bar-item-height` is shared by toolbar and menubar buttons), and make sure it can't be confused with an existing component (e.g. `.tox-button`).
    - Add a comment listing who uses it, so it's clear what changing it affects.
    - Don't create a global for a value that is only coincidentally shared, or that means nothing on its own (`0`, `none`). Let each component declare its own.
    - LESS comments can be out of date (e.g. claiming two components share a value). Compare the actual values before promoting anything.
    - Put a design token, a root value or a scale such as a spacing or z-index, in `global-custom-properties.less`. Put a global named after a UI role, or one that uses `light-dark()`, in `global-custom-properties-ui.less`. [Content UI](#content-ui), step 3, has the full rules.

8. **Convert Fixed-Value LESS Variables and Keep State Chains**\
LESS variables holding fixed values (`border: 0`, `box-shadow: none`, `transform: none`, `font-style: normal`, sizes) get component Custom Properties too. Some are documented skinning hooks (e.g. "set to `translateY(1px)` for a small push down effect"), and they would be lost when LESS is removed. Plain CSS values that were never LESS variables (`padding: 4px 12px`) stay as they are.

    When LESS derives states from each other, mirror the chain, as `button-secondary.less` does: overriding the base value then changes every state, and each state can still be overridden on its own.

    ```less
    --tox-private-toolbar-button-border: 0;
    --tox-private-toolbar-button-hover-border: var(--tox-private-toolbar-button-border);
    --tox-private-toolbar-button-focus-border: var(--tox-private-toolbar-button-hover-border);
    ```

    
9. **CSS Color Calculations (Relative Colors)**\
    Here’s how to translate LESS color adjustments into modern CSS:
    
    **LESS**
    
    ```less
    darken(@bg, 6%);
    lighten(@bg, 14%);
    ```
    
    **CSS Equivalent**
    
    ```css
    hsl(from var(--tox-private-bg) h s calc(l - 6));
    hsl(from var(--tox-private-bg) h s calc(l + 14));
    ```
    
    **Explanation**
    
    - We're using the `hsl()` function because it allows direct manipulation of the **lightness** channel.
    - The `from` keyword tells the browser to extract color channels from the input color (it can be represented as a hexadecimal value, rgb, hex or any other valid CSS color declaration).
    - You then explicitly define each channel (hue, saturation, lightness), adjusting only what you need

10. **Replace Theme-Based LESS Logic**\
When creating CSS Custom Properties avoid using LESS functions like `contrast()` or `.bg-luma-checker`. Instead, use:
    - The `light-dark()` function
    - Relative color syntax in `hsl()` or other color models

    Content UI can't use `light-dark()`: see [Content UI](#content-ui).
    
    Example: 
    
    ```less
    .tox-button when (@custom-properties-enabled = true) {
      // simple light-dark function usage:
      --tox-private-btn-bg: light-dark(#fff, #000);

      // using relative colors syntax inside light dark function:
      --tox-private-btn-bg: light-dark(
        hsl(from var(--tox-private-bg) h s calc(l + 14)),
        hsl(from var(--tox-private-bg) h s calc(l - 6))
      );
    }
    ``` 

    > **Avoid mixing LESS logic inside CSS Custom Property declarations. Keeping them purely in CSS will simplify the path to Modern CSS stage.**
    > 

    Keep everything in the component file. Don't override Custom Properties in skin files (e.g. `skins/ui/dark/skin.less`): it splits the component across files and breaks `--tox-private-color-scheme: light dark`, where one skin follows the system theme.

    `light-dark()` only accepts colors, so it can't switch a whole value such as `box-shadow: none`. Switch the colors instead. A shadow whose colors are all transparent paints nothing, and `css-parity` treats it as `none`:

    ```less
    // The dark skin has no menu shadow
    --tox-private-menu-box-shadow:
      0 0 2px 0 light-dark(hsl(from var(--tox-private-color-black) h s l / 20%), transparent),
      0 4px 8px 0 light-dark(hsl(from var(--tox-private-color-black) h s l / 15%), transparent);
    ```

    CSS has no equivalent of LESS's `contrast()` against an arbitrary color yet (e.g. picking black or white text for a thumb colored with the tint). Use the value LESS resolves to, and add a comment saying why.

    <details>
    <summary><strong>How does <code>light-dark()</code> function work?</strong></summary>
    <p>The <code>light-dark()</code> function automatically responds to the end user’s system theme (light or dark mode). This removes the need for maintaining separate light and dark skins.<br/>
    However, not all integrators may want the editor to adjust dynamically based on the system settings. Some applications may only support a single theme regardless of the user’s device preferences.
    To support this flexibility, we introduced global CSS Custom Property to control theme behavior:
    </p>
    <table>
        <tr>
        <td><code>--tox-private-color-scheme: light</code></td>
        <td>
          <ul>
            <li>Forces the editor to use light mode colors only.</li>
            <li>This is equivalent to the current default mode.</li>
          </ul>
        </td>
        </tr>
        <tr>
          <td><code>--tox-private-color-scheme: dark</code></td>
        <td>
          <ul>
            <li>Forces the editor to use dark mode colors only.</li>
            <li>This is equivalent to the current dark mode.</li>
          </ul>
        </td>
        </tr>
        <tr>
          <td><code>--tox-private-color-scheme: light dark</code></td>
        <td>
          <ul>
            <li>Enables the editor to dynamically adapt to the end user's system theme using the light-dark() function.</li>
            <li>This is the most modern, system-integrated approach.</li>
          </ul>
        </td>
        </tr>
    </table>
    </details>
    <br/>

11. **Verify Parity with the `css-parity` Tool**\
Once a component's rules are converted, confirm the custom-properties (flag on) output resolves to the same computed values as the LESS (flag off) output. Run it from `editor/modules/oxide/` — there's nothing to register:

    ```bash
    bun run css-parity
    ```

    It compiles the `default` and `dark` skins twice each (flag off/on), renders a DOM for every selector in the skin into headless Chromium — one page per compile per emulated media scenario — and compares the computed values. Each skin is checked as its UI (`skin.less`) and its content UI (`content.less` and `content.inline.less`, see [Content UI](#content-ui)). `:hover`/`:active`/`:focus`/`:focus-within`/`:focus-visible`/`:visited` are forced through the DevTools protocol, `:has()`, `:checked`, `:disabled` and structural pseudo-classes are synthesized, and rules inside `@media` are evaluated under emulated narrow-viewport, forced-colors and print conditions. The DOM follows BEM: an element class (`.tox-dialog__header`) is placed inside its block (`.tox-dialog`), and a modifier class (`.tox-checkbox--disabled`) also gets its base class (`.tox-checkbox`), so Custom Properties declared on a component's root reach the rules that read them. Markup that nests one block inside another (e.g. `.tox-comment-thread` inside `.tox-comment`) can't be inferred from BEM names; list it in `KNOWN_ANCESTORS` in `tools/css-parity/css-rules.ts`. Only the custom properties build declares a `color-scheme` (`light-dark()` needs it), so the LESS page is given the same one — otherwise every system color, scrollbar and native control would differ in the dark skin. The run takes a few seconds and prints:

    - ❌ computed-value mismatches, grouped by component, and content UI declarations that set `color-scheme` or use `light-dark()` — the only things that fail the run (exit code 1);
    - ⚠️ selectors the tool couldn't build a matching DOM for, or whose pseudo-element Chromium can't compute (e.g. `::-webkit-slider-thumb`), so their own values may not have been compared;
    - ⚠️ selectors compared against the fallback: a Custom Property the rule reads is declared somewhere, but not on the element or any ancestor, even after the BEM context is added, so the `var()` fallback (the LESS value) is what got compared. It usually means the rule reads another component's Custom Property (see step 7);
    - ⏭️ selectors Chromium doesn't support (`::-moz-*`, `::-ms-*`), `@media` rules no emulated scenario matches, and rules inside other at-rules (e.g. `@supports`) or nested inside another rule.

    The tool lives in `editor/modules/oxide/tools/css-parity/` and is a local check, not run in CI.

    A conversion is done when the run passes **and** shows no ⚠️ warnings. Never leave a mismatch that "looks the same": either make the values match, or teach the tool the equivalence narrowly, with a comment in both the tool and the component.

    `css-parity` only checks the `default` and `dark` skins, with and without the flag. It doesn't cover the `tinymce-5` skins or the premium skins. So also compile those skins with the flag off before and after your change, and compare them (treat `var(--tox-private-*, fallback)` as its fallback). Differences are only acceptable when they are the same value written differently, e.g. `0.075s` and `calc(0.15s / 2)`. This is how dropped composite fallbacks (step 3) and invalid `calc()`s (step 4) are found.

### LESS gotchas

- LESS evaluates its own functions with CSS names, such as `max()`, and fails on Custom Properties inside them. Escape the value: `--x: ~"max(var(--a) - var(--b), 0px)";`.
- LESS evaluates math and functions inside a `var()` fallback (`var(--x, @a - 1px)` compiles to `var(--x, -1px)`), which is what makes step 4 work.
- A `+` followed by a line break inside a Custom Property can break minification (see the comment in `button-secondary.less`); keep `calc(l + 15)` on one line or write `calc(l - -15)`.


## Content UI

Content UI is TinyMCE's own styling for the editable area: selection, resize handles, anchors, comments, merge tags, placeholders and diffs. It ships with the UI skin as `content.css` and `content.inline.css`, built from `src/less/skins/ui/*/content*.less` and the feature folders in `src/less/theme/content/`.

### Content UI and content skins

Both end up in the content document (the iframe, or the page in inline mode), but they style different things and come from different options. The following table compares them:

| | Content UI | Content skins |
| --- | --- | --- |
| Styles | What TinyMCE renders or marks in the content: selection outlines, resize handles, anchor icons, comment highlights, checklist boxes | The integrator's document: fonts, headings, links, tables, blockquotes |
| Selected by | The `skin` option. The skin loads its own `content.css` (iframe mode) or `content.inline.css` (inline mode) | The `content_css` option: `default`, `dark`, `document`, `writer`, `tinymce-5`, `tinymce-5-dark`, or the integrator's own URLs. The default is `default` in iframe mode and none in inline mode, and skin names only resolve in iframe mode |
| Source | `src/less/skins/ui/<skin>/content*.less` and `src/less/theme/content/` | `src/less/skins/content/<name>/content.less` |
| Built to | `skins/ui/<skin>/content.css` and `content.inline.css` | `skins/content/<name>/content.css` |
| Owner | TinyMCE. Integrators change it only through a custom skin | The integrator, who usually replaces it with CSS that matches their site |
| Custom Properties | Yes: this section | No. Content skins stay plain CSS |

The two are independent. Any skin works with any content CSS, so the dark skin can run on the light `default` content CSS. Content UI then follows the skin, and the document follows the content CSS: comment highlights are dark on a white page. In Storybook, the Skin toolbar switch picks the UI skin and its content UI, and the Content CSS switch picks the content skin.

### Differences from the UI skin

Content UI follows every rule in the preceding steps, except for how it switches between light and dark. The following table compares the two:

| | UI skin | Content UI |
| --- | --- | --- |
| Declaration root | `.tox` | `.mce-content-body` |
| Global Custom Properties | The shared design tokens, plus the UI role and `light-dark()` globals on `.tox` | The shared design tokens, plus content UI's own globals on `.mce-content-body`: the switch, and the `light-dark()` globals it reads, written for content UI |
| Scheme switch | `--tox-private-color-scheme: light \| dark \| light dark` | `--tox-private-content-ui-dark: 0 \| 1 \| var(--tox-private-content-ui-system-dark)` |
| How the switch applies | `color-scheme` on `.tox` | Components read the number; nothing sets `color-scheme` |
| A color per scheme | `light-dark(<light>, <dark>)` | A `-light` and a `-dark` property, which the property rules read picks from with `color-mix(in srgb, <dark> calc(var(--tox-private-content-ui-dark) * 100%), <light>)` |
| Icon colors | Icons are inline SVGs, so `fill` takes a `light-dark()` color | Icons are SVG data URLs, which can't be recolored: two background layers hold the light and the dark SVG, and the inactive one is sized to 0 |
| Where a skin sets the switch | `skins/ui/<skin>/skin.less` | `skins/ui/<skin>/content.less` |

### Why content UI doesn't use `color-scheme`

The editable area belongs to the integrator. Their content CSS can use `light-dark()`, `prefers-color-scheme`, system colors and native form controls, and all of these resolve against the `color-scheme` of the element they are on. Content UI must not change that, so it never sets `color-scheme`:

- Not on `.mce-content-body` or `:root`. In iframe mode that changes the whole document, and in inline mode `:root` is the integrator's page.
- Not on a component either. Comments wrap the integrator's text, and the accessibility checker marks the integrator's own elements:

    ```less
    span.tox-comment {
      color-scheme: dark; // ❌ links and <code> inside the comment switch to the integrator's dark colors on a light page
    }
    ```

The UI skin's `color-scheme` doesn't reach the content either: the iframe is a separate document, and in inline mode the content isn't inside `.tox`. Without a `color-scheme`, `light-dark()` always resolves to its first value, so content UI can't use it.

Instead, the skin sets a number, `--tox-private-content-ui-dark`, and components read it. The skin decides how content UI looks, and the integrator's content CSS decides how their content looks. A dark skin on light content shows dark comment highlights, as `@content-ui-darkmode: true` does. The number replaces `--tox-private-content-ui-darkmode: false`: CSS can only act on a `true`/`false` value through style queries, which Firefox doesn't support, but it can calculate with a number in `calc()` and `color-mix()`.

### Converting content UI

1. **Declare Custom Properties on `.mce-content-body`**\
`.mce-content-body` plays the role `.tox` plays for the UI. It's on the content root in both modes: the iframe's `<body>`, and the editable element in inline mode. Elements that TinyMCE adds with JavaScript, such as table resize bars and image resize handles, are appended to `editor.getBody()`, so they inherit from it too. A feature class on the same element, such as `.tox-comments-visible`, works as a root as well. Don't use `:root`: in inline mode it's the integrator's page.

    The diff styles are the exception. They also render inside the UI (`components/tinymceai/ai-review.less`), so their root is `.tox, .mce-content-body`.

2. **Name properties `--tox-private-content-ui-<feature>-<property>`**\
Content UI and the UI share feature names (`checklist`, `comments`, `table`), so the `content-ui-` segment keeps them apart: `--tox-private-content-ui-comments-background-color`. Globals keep their UI names, such as `--tox-private-color-tint`.

3. **Share global Custom Properties between both roots**\
LESS has one set of global variables, `theme/globals/global-variables.less`. The UI (`theme.less`) and content UI (`content-ui.less`) both import it, and each output overrides only what differs: `skins/ui/dark/content.less` overrides `@color-active` and nothing else among the globals. Global Custom Properties follow the same model, in three files next to each other in `theme/globals/`:

    1. **Shared**, `global-custom-properties.less`, on `.tox, .mce-content-body`: the design tokens, the root values and scales any surface can use. That's the root colors and base value, the fonts, the `pad-*` spacings, the focus outline width and both z-index stacks, none of them using `light-dark()`. Both outputs import it, whether content UI reads a token yet or not. Each value is declared once, so the UI and content UI can't drift apart, and scales such as the z-index stack stay together.
    2. **UI**, `global-custom-properties-ui.less`, on `.tox`: `color-scheme`, the globals named after a UI role (`control-*`, `field-*`, `bar-*`, the editor frame, panels, the role-named shadows, breakpoints), and every global whose value uses `light-dark()`, directly or through another global (`--tox-private-border-color` is derived from the `light-dark()` background). A UI role global can read the shared tokens: `control-padding-x` is `var(--tox-private-pad-md)`. Only `theme.less` imports it.
    3. **Content UI**, `global-custom-properties-content-ui.less`, on `.mce-content-body`: the switch, and the globals from block 2 that content UI reads, written again for content UI. Only `content-ui.less` imports it.

    `content-ui.less` also has to import `globals/feature-flags`, as `theme.less` does, so its guards can read `@custom-properties-enabled`.

    ```less
    // 1. global-custom-properties.less: no light-dark(), for both roots.
    // LESS guards only allow a single selector, so the guard is nested.
    .tox,
    .mce-content-body {
      & when (@custom-properties-enabled = true) {
        --tox-private-color-tint: #006ce7;
        --tox-private-color-black: #222f3e;
        --tox-private-color-white: #fff;
        --tox-private-color-error: #c00;
      }
    }

    // 2. global-custom-properties-ui.less
    .tox when (@custom-properties-enabled = true) {
      --tox-private-color-scheme: light;
      color-scheme: var(--tox-private-color-scheme);
      --tox-private-background-color: light-dark(#fff, #222F3E);
      --tox-private-color-active: light-dark(#ffcf30, #006ce7);
    }

    // 3. global-custom-properties-content-ui.less
    .mce-content-body when (@custom-properties-enabled = true) {
      --tox-private-content-ui-dark: 0;
      --tox-private-content-ui-system-dark: 0; // 0 or 1 from the system preference

      --tox-private-background-color: var(--tox-private-color-white); // white in every skin's content UI
      --tox-private-color-active-light: #ffcf30; // no global holds #ffcf30
      --tox-private-color-active-dark: var(--tox-private-color-tint);
      --tox-private-color-active: color-mix(in srgb, var(--tox-private-color-active-dark) calc(var(--tox-private-content-ui-dark) * 100%), var(--tox-private-color-active-light));
    }

    @media (prefers-color-scheme: dark) {
      .mce-content-body when (@custom-properties-enabled = true) {
        --tox-private-content-ui-system-dark: 1;
      }
    }
    ```

    Follow these rules for the three blocks:

    - **No `light-dark()` on `.mce-content-body`.** Without a `color-scheme`, a `light-dark()` global resolves to its light value in content UI, even in the dark skin, and nothing shows that it's wrong. That's why block 1 holds no `light-dark()`, not even through another global, and why `color-scheme` and the `light-dark()` globals stay in block 2, which content UI never imports.
    - **Write each global in block 3 the way the content UI LESS computes it, from block 1 globals.** `@background-color` is white in every skin's content UI, so it's `var(--tox-private-color-white)`. Where the value changes with dark mode, declare a `-light`/`-dark` pair (step 5): `skins/ui/dark/content.less` sets `@color-active: @color-tint`, so `--tox-private-color-active-dark` is `var(--tox-private-color-tint)`. Write a literal value only when no block 1 global holds it and none can compute it, such as the light active color `#ffcf30`.
    - **Add a global to block 3 when a content UI rule starts reading it.** A block 2 global that block 3 doesn't declare isn't defined in content UI, so the rule falls back to its LESS value. It still works with the flag on, but has no value once LESS is removed.
    - **Block 1 never reads block 2.** A token that gets a `light-dark()` value, or starts reading a block 2 global, moves to block 2, with its content UI value in block 3 if content UI reads it. `custom-properties-check` fails on such a reference, because content UI doesn't declare the block 2 global.
    - **A content UI rule that needs a UI role value gets its own content UI property** rather than reading the UI's: content UI has no controls, fields or toolbars.

    A rule that renders in both places, such as the diff styles, resolves the UI value under `.tox` and the content UI value under `.mce-content-body`. In inline mode, `skin.css` and `content.inline.css` both declare block 1 on the same page, on different roots and with the same values, so they don't conflict.

4. **Set the switch in the skin's content UI file**\
`--tox-private-content-ui-dark` is the one Custom Property a skin sets outside the component files, as `skin.less` does for `--tox-private-color-scheme`. Set it where the skin sets `@content-ui-darkmode`:

    ```less
    // skins/ui/dark/content.less
    .mce-content-body when (@custom-properties-enabled = true) {
      --tox-private-content-ui-dark: 1;
    }
    ```

    The switch takes one of three values:

    - `0`: light content UI (the default).
    - `1`: dark content UI.
    - `var(--tox-private-content-ui-system-dark)`: follow the system, like `--tox-private-color-scheme: light dark`.

    `skins/ui/dark/content.inline.less` doesn't set `@content-ui-darkmode`, so inline content UI is light in the dark skin. Set the switch in the same files that set the LESS flag, so the flag-on output computes the same as flag-off.

5. **Switch colors with a `-light`/`-dark` pair**\
Each `@content-ui-darkmode` guard or `if()` becomes three properties: the light and the dark color as plain values, named `<property>-light` and `<property>-dark`, and the property the rules read, which picks one of the pair by the switch. At `0` it computes to the light color, at `1` to the dark one. Skins and integrators set the pair and never touch the `color-mix()`, the same way a UI value takes `light-dark(<light>, <dark>)`. Icons follow the same naming (step 6).

    Derive each side of a pair from the matching side of the globals it reads, such as `--tox-private-color-active-dark` for the dark side. `color-mix(in srgb, …)` mixes the same way as LESS's `mix()`: `mix(@a, @b, 20%)` is `color-mix(in srgb, @a 20%, @b)`. Keep the LESS variable as the fallback, as for any other property:

    ```less
    // LESS before
    @document-comment-color: if(@content-ui-darkmode = true, mix(@color-active, @color-black, 20%), lighten(@color-active, 20%));

    // Custom Properties
    .tox-comments-visible when (@custom-properties-enabled = true) {
      --tox-private-content-ui-comments-color-light: hsl(from var(--tox-private-color-active-light) h s calc(l + 20));
      --tox-private-content-ui-comments-color-dark: color-mix(in srgb, var(--tox-private-color-active-dark) 20%, var(--tox-private-color-black));
      --tox-private-content-ui-comments-color: color-mix(in srgb,
        var(--tox-private-content-ui-comments-color-dark) calc(var(--tox-private-content-ui-dark) * 100%),
        var(--tox-private-content-ui-comments-color-light));
      --tox-private-content-ui-comments-background-color: var(--tox-private-content-ui-comments-color);
    }

    .tox-comments-visible span.tox-comment:not([data-mce-selected]) {
      background-color: var(--tox-private-content-ui-comments-background-color, @document-comment-background-color);
    }
    ```

6. **Switch icons with two background layers**\
`light-dark()` only takes colors, and an SVG in a data URL can't read Custom Properties. Put the light and the dark icon in two background layers, and size the inactive one to `0`, so it isn't painted. Unlike `mask-image`, this works on an `<img>` (the object placeholder) and on elements with content (an anchor with text), because it doesn't clip the element.

    Store each icon in a Custom Property, declared on the root at the beginning of the component file, and let the rules read the properties:

    - **Use a literal data URL**, because declarations can't hold LESS functions such as `data-uri()`. Write the SVG on one line, with single quotes and `#` as `%23`, so it stays readable.
    - **Don't link the SVG files.** A relative `url()` only resolves when the browser loads `content.css` from `skins/ui/<skin>/`. TinyMCE can also load a bundled skin, whose CSS it injects as a string into a `<style>` element. There a relative URL resolves against the page or the iframe, and the icon isn't found. A data URL keeps the CSS self-contained.
    - **Name the icons after the scheme they're for:** `--tox-private-content-ui-<feature>-icon-light` and `-icon-dark`. The source files are named the other way round: `anchor-light.svg` is the light-colored icon, so it's the one for dark mode.

    **Style each flag state separately.** The runtime switch is a number, but `@content-ui-darkmode` has to stay `true` or `false`. It's public API: integrators' skins set it as a boolean, as `skins/ui/dark/content.less` does, and can use it in their own guards and `if()`s. So the two outputs switch icons differently:

    - **Flag off:** keep the original `@content-ui-darkmode` guards, each still picking one `data-uri()` background, and add `@custom-properties-enabled = false` to them. The flag-off output stays exactly as it was.
    - **Flag on:** a separate `@custom-properties-enabled = true` block holds the two layers and the `calc()` sizes that read `--tox-private-content-ui-dark`. It's plain CSS without fallbacks, an exception to step 3: the block only compiles with the flag on, when the icon properties and the switch are always declared.

    Don't share one declaration between the two by deriving a number from `@content-ui-darkmode` for the `var()` fallbacks.

    ```less
    // anchor.less
    .mce-content-body when (@custom-properties-enabled = true) {
      // anchor.svg
      --tox-private-content-ui-anchor-icon-light: url("data:image/svg+xml;charset=UTF-8,<svg width='8' height='12' xmlns='http://www.w3.org/2000/svg'><path d='M0 0L8 0 8 12 4.09117821 9 0 12z'/></svg>");
      // anchor-light.svg
      --tox-private-content-ui-anchor-icon-dark: url("data:image/svg+xml;charset=UTF-8,<svg width='8' height='12' xmlns='http://www.w3.org/2000/svg'><path d='M0 0L8 0 8 12 4.09117821 9 0 12z' fill='%23cccccc'/></svg>");
    }

    .mce-content-body .mce-item-anchor {
      & when (@custom-properties-enabled = false) and (@content-ui-darkmode = true) {
        background: transparent data-uri('image/svg+xml;charset=UTF-8', '../../../../svg/anchor-light.svg') no-repeat center;
      }

      & when (@custom-properties-enabled = false) and (@content-ui-darkmode = false) {
        background: transparent data-uri('image/svg+xml;charset=UTF-8', '../../../../svg/anchor.svg') no-repeat center;
      }

      & when (@custom-properties-enabled = true) {
        background-color: transparent;
        background-image: var(--tox-private-content-ui-anchor-icon-light), var(--tox-private-content-ui-anchor-icon-dark);
        background-position: center;
        background-repeat: no-repeat;
        background-size:
          calc((1 - var(--tox-private-content-ui-dark)) * 8px) calc((1 - var(--tox-private-content-ui-dark)) * 12px),
          calc(var(--tox-private-content-ui-dark) * 8px) calc(var(--tox-private-content-ui-dark) * 12px);
      }
    }
    ```

    The two outputs paint the same icon, but their computed values differ: one layer at its natural size against two layers with one sized to `0`. css-parity lines the layers up before comparing them (step 7).

    A pseudo-element that draws its icon as a `content` image, like the checklist checkbox, gets the same two layers with `content: ''`, sized in `%` so they fill its box. The content image sits on the text baseline, and the background stays in the box, so the icon can move by about a pixel, depending on the font.

    A skin can replace an icon by setting its property, as with any other component property.

7. **Verify the output**\
Run `bun run css-parity`, as step 11 describes. For content UI it compares `content.css` and `content.inline.css` of the `default` and `dark` skins, flag off against flag on, with every target built inside a `<body class="mce-content-body">` root. Classes TinyMCE puts on that root (`mce-visualblocks`, `tox-comments-visible`, the preview `--selectable` classes) are applied to it, not nested inside it; list any new one in `CONTENT_UI_ROOT` in `tools/css-parity/css-rules.ts`. The run fails when the flag-on content UI sets `color-scheme` or uses `light-dark()`, which would mean a UI declaration reached content UI. It treats these as equal:

    - `color(srgb …)` and the hex LESS outputs, as the same color.
    - A readable data URL and the percent-encoded one `data-uri()` writes, as the same image. For an SVG it also ignores the source file's formatting: double or single quotes around attributes, whitespace between tags, and the trailing newline.
    - A background layer sized to `0`, as not painted, and an SVG drawn at its own `width` and `height`, as `auto`. That's how a flag-on icon pair matches the single flag-off layer (step 6).
    - An SVG `content` image in a box exactly its own size, and the same SVG as a background filling the box, as the same picture (step 6). Computed values don't show where the font puts the baseline, so check the icon's position in Storybook.

    For the `tinymce-5` and premium skins, compile `content.css` and `content.inline.css` with the flag off before and after your change, and compare them as step 11 describes.

    In Storybook, the Internal/Editor stories (Full Editor, Inline) render content UI in the editor, in iframe and inline mode. The Custom properties switch loads the flag-on or the LESS content UI, and overrides reach inside the editor iframe. The CSS Properties panel lists **Global** (the shared tokens), **UI / Global** and **Content UI / Global** first, then the **UI / …** and **Content UI / …** component groups.

---

## Summary

| Step | Description |
| --- | --- |
| Global Setup | Feature flag and global variables must be in place |
| Feature Flag | Use `@custom-properties-enabled` for safe feature rollout |
| Skins | Skins built on LESS variables (Oxide, premium, integrators') must keep working with the flag off. LESS variables are public API |
| CSS Variables | Use `tox-private` prefixed variables with the same LESS fallbacks as before, including composite ones |
| Valid Calculations | Keep LESS math on lengths in the fallback (`var(--x, @a - 1px)`), so a unitless `0` can't break `calc()` |
| Declaration Root | Declare Custom Properties on the component's real root element(s) |
| Global Variables | Prefer using a global CSS Custom Properties and promote shared variables to global scope, named by role |
| Fixed Values and States | Convert fixed-value LESS variables too, and mirror LESS state chains |
| Theme Logic | Replace LESS functions with `light-dark()` and use relative colors syntax; keep everything in the component file |
| Verify Parity | `bun run css-parity` passes with no warnings, and the flag-off output of the other skins computes the same as before |
| Content UI | Root on `.mce-content-body`, no `color-scheme` or `light-dark()`: colors and icons switch on `--tox-private-content-ui-dark` |



