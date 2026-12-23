# System Design 4 Knowledge Map: source

The page itself is `../system-design-4-knowledge-map.html`. Never edit it by hand; it is built from this folder.

1. Edit `resources.mjs`: copy an existing entry, change the fields. The field list is at the top of the file.
   To link a book's PDF, add `ebook: 'File name.pdf'` with a file from `../ebooks`.
2. Run `node knowledge-map/build.mjs`. It stops with a clear message if an entry is wrong.
3. Run `node knowledge-map/build.mjs --links` now and then to find dead links.

Layout and styles are in `template.html`.

The page works on its own, except the PDF links: those need the `ebooks/` folder next to it.
