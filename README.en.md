# Everyday Table｜日日有味

**[繁體中文 README](README.md) · [開啟繁中版](https://jasper-tsai.github.io/everyday-table/?lang=zh)**

[Open in English](https://jasper-tsai.github.io/everyday-table/?lang=en) and search by dish, ingredient, or kitchen tool. Each recipe includes quantities, prep instructions, and cues for what to look for as you cook.

Built with GPT-6.3 Astra

| [![Tomato and Egg Stir-Fry](docs/media/tomato-eggs/cover.svg)](https://jasper-tsai.github.io/everyday-table/?lang=en#/r/tomato-eggs) | [![Scallion Oil Noodles](docs/media/scallion-noodles/cover.svg)](https://jasper-tsai.github.io/everyday-table/?lang=en#/r/scallion-noodles) | [![Pan-Fried Tofu](docs/media/pan-tofu/cover.svg)](https://jasper-tsai.github.io/everyday-table/?lang=en#/r/pan-tofu) | [![Creamy Pumpkin Soup](docs/media/pumpkin-soup/cover.svg)](https://jasper-tsai.github.io/everyday-table/?lang=en#/r/pumpkin-soup) |
| :---: | :---: | :---: | :---: |
| [Tomato and Egg Stir-Fry](https://jasper-tsai.github.io/everyday-table/?lang=en#/r/tomato-eggs) | [Scallion Oil Noodles](https://jasper-tsai.github.io/everyday-table/?lang=en#/r/scallion-noodles) | [Pan-Fried Tofu](https://jasper-tsai.github.io/everyday-table/?lang=en#/r/pan-tofu) | [Creamy Pumpkin Soup](https://jasper-tsai.github.io/everyday-table/?lang=en#/r/pumpkin-soup) |

A link with `?lang=en` or `?lang=zh` takes precedence over your language preference. Without either parameter, the site uses the language you last selected in this browser, defaulting to Traditional Chinese. Both languages share your personal recipes, photos, favorites, and ingredient checklists. Switching to English gives you an English ChatGPT prompt and leaves your own recipes in their original language.

## Add a recipe

From **Recipes** or **Favorites**, select **Add recipe** and choose one of three options.

- **Save link** — Paste a recipe URL and optionally add a title and notes. If you leave the title blank, the site uses the hostname. This saves a bookmark without fetching the page.
- **Enter manually** — Give the dish a title. Enter at least one ingredient and one step, each on its own line. Cooking time, servings, and notes are optional.
- **ChatGPT** — Select **Copy prompt**, then **Open ChatGPT**. Paste the prompt into your own chat and add the recipe text or a public URL. If ChatGPT can’t read the page, paste the original text. Bring the JSON response back to Everyday Table and select **Review recipe**. Check the quantities, timing, and steps against the original.

Use a full HTTP or HTTPS URL without a username or password. You can attach one JPEG, PNG, or WebP photo up to 5 MiB that your browser can display.

Select **Save recipe** to add the recipe to your favorites automatically. If you remove it from **Favorites**, you can still find it in **Recipes**. Open a personal recipe to edit or delete it.

### Try a sample import

Paste this example into the **ChatGPT** response field. The importer accepts one JSON object, with or without a Markdown code fence. The required fields are `title`, `ingredients`, and `steps`. Each entry in the two arrays must be a single line of text.

```json
{
  "title": "Sesame Cucumber Salad",
  "url": "",
  "notes": "For more tang, add another half teaspoon of rice vinegar.",
  "time": "10 minutes",
  "portion": "Serves 2",
  "ingredients": ["2 small cucumbers", "1/4 tsp salt", "2 tsp rice vinegar", "1 tsp sesame oil", "1 tsp toasted white sesame seeds"],
  "steps": [
    "Wash the cucumbers and slice them thinly.",
    "Toss with the salt, let stand for 5 minutes, then drain.",
    "Toss with the rice vinegar, sesame oil, and sesame seeds. Serve immediately."
  ]
}
```

## Storage and privacy

- Your browser stores personal recipes and photos in `IndexedDB` and favorites and ingredient checklists in `localStorage`. Everyday Table does not upload, publish, or sync this data across devices. A local preview and the public site have separate storage.
- **Open ChatGPT** opens a new tab. You choose what to paste and send to ChatGPT. Remove personal information and private links first.
- Clearing site data or ending a private browsing session can erase your records. Keep separate copies of important recipes. If browser storage is disabled or full, you may be unable to save changes. You can still read the public recipes.

## Preview and test locally

From the repository root, start a static server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open <http://127.0.0.1:8000/?lang=en>. The site loads recipes over HTTP, so opening the HTML file directly won’t work. Press Ctrl+C to stop the server.

Run the tests with Node.js 20 or later and npm. No package installation or running server is required.

```sh
npm test
```

Tests cover imports, recipe fields, unique IDs, relative paths, media files, and the homepage credit. After editing the catalogs, search for a dish in both languages and open it to check the images, ingredients, and steps. Check off an ingredient and switch languages to verify that the same item stays checked.

## Maintain the public recipes

1. Update both `docs/menu.json` (Traditional Chinese) and `docs/menu.en.json` (English). Keep IDs, recipe order, media paths, group structure, and ingredient order within each group identical so links and checklists stay in sync. To add a dish, copy an entry in each catalog and give both copies the same new, unique `id`, such as `ginger-rice`. Use lowercase letters and digits with hyphens between words. Keep existing IDs stable to preserve favorites.
2. Fill in `title`, `intro`, total time (`time`), hands-on time (`active`), servings (`portion`), and `tip`. Use arrays of strings for `aliases`, `tags`, `tools`, and `notes`, or `[]` if empty. For original recipes, use the site name from the corresponding catalog in `source.name`.
3. Organize ingredients by purpose in `groups`. Give each group a `name` and an `items` array. Each row contains an ingredient, quantity, and short note, for example `["White rice", "1 cup", ""]`. Each entry in `steps` needs a `title`, an `instruction`, and a `cue` that helps the cook judge heat or doneness.
4. For an SVG cover, place the file at `docs/media/<id>/cover.svg`, set `cover` to `media/<id>/cover.svg`, and describe the dish in `imageAlt`. WebP, JPEG, PNG, GIF, and AVIF images are also supported. For optional media (`video`, video poster `finish`, recipe `card`, and `steps[].image`), use only a filename from the same folder, such as `demo.mp4`. Use letters, digits, underscores, hyphens, and periods in filenames.

GitHub Pages publishes the `docs/` folder on `main`. Only include material you can share publicly. Before using someone else’s work, check that you have permission to reproduce and distribute it. Credit the author or source in `source.name` as required. You can link to the original with a public HTTPS URL in `source.url`.
