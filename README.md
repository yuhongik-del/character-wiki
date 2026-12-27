# DD__h58's character wiki

Original characters, artwork and comics by DD__h58: https://yuhongik-del.github.io/character-wiki/

## How it works

- A static site with no build step, served by GitHub Pages from `main`.
- `data/wiki.json` holds every page, and `img/` holds the pictures.
- The owner edits on the site itself. **Owner sign-in** (bottom of every page) takes a fine-grained GitHub key limited to this repository with **Contents: Read and write**. The key stays in that browser. Each save is one commit.

## Changing the code

`index.html` loads the style and script files with a version, such as `style.css?v=1a2b3c4d`. Change that version whenever the file changes, so browsers do not mix an old file with a new page.
