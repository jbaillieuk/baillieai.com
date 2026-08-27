# baillieai.com

Personal website for Jordan Baillie. Jekyll 4, deployed to GitHub Pages from `main`
by [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

## Local development

```bash
./serve
```

Then open <http://127.0.0.1:8080>. Live reload is on, so saving a file
refreshes the browser. `Ctrl-C` or `./serve stop` to stop it, `./serve 4000`
for a different port.

The script sets its own PATH, so it works from any terminal. If you would
rather run Jekyll directly, `bundle exec jekyll serve` works too — `.ruby-version`
pins this project to Ruby 3.3.8 via rbenv, matching the version CI uses.

<details>
<summary>Setting this up on a new machine</summary>

macOS system Ruby is 2.6 and cannot run Jekyll 4. Ruby also needs OpenSSL and
libyaml, neither of which macOS ships headers for.

```bash
git clone https://github.com/rbenv/rbenv.git ~/.rbenv
git clone https://github.com/rbenv/ruby-build.git ~/.rbenv/plugins/ruby-build
echo 'eval "$(~/.rbenv/bin/rbenv init - zsh)"' >> ~/.zshrc

# libyaml, or the psych extension fails to build
curl -sSL https://github.com/yaml/libyaml/releases/download/0.2.5/yaml-0.2.5.tar.gz | tar xz
cd yaml-0.2.5 && ./configure --prefix="$HOME/.local/deps" && make && make install && cd ..

RUBY_CONFIGURE_OPTS="--with-libyaml-dir=$HOME/.local/deps" rbenv install 3.3.8
gem install bundler -v 4.0.4
bundle install
```

If `bundle install` complains about platforms, the lockfile was generated on
Windows: `bundle lock --add-platform arm64-darwin`.

</details>

## Structure

| Path | Purpose |
| --- | --- |
| `_data/munros.yml` | Reference list of all 282 Munros: name, height, region, grid ref, coordinates. |
| `_data/climbed_munros.yml` | Ascents only: name, date, companions. Joined to `munros.yml` on name. |
| `_layouts/default.html` | The only layout: shell, nav, head metadata. |
| `assets/css/site.css` | Site-specific styles. Everything else in `_sass/` is inherited from al-folio. |
| `assets/js/` | `theme.js` (light/dark), `nav.js` (mobile nav), `hiking-map.js` (Leaflet map). |
| `assets/lib/leaflet/` | Vendored Leaflet 1.9.4. |
| `sitemap.xml` | Generated from Liquid; no plugins required. |

## Adding a Munro

Add three lines to `_data/climbed_munros.yml`:

```yaml
- name: "Ben Nevis"
  climbed_date: 2026-09-01
  companions: "Solo"
```

The name must match `munros.yml` exactly — height, region, grid reference and
coordinates are read from there, never repeated here. A name that does not
match simply will not render, which catches typos.

`companions` takes `"Solo"` or a comma-separated list. Omit `climbed_date` if
unknown and the row does not render.

`munros.yml` should not normally need editing. Names, heights and regions follow
[Walkhighlands](https://www.walkhighlands.co.uk/munros/); grid references and
coordinates come from the [Database of British and Irish Hills](http://www.hills-database.co.uk/)
v18.3.
