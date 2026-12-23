This project uses a custom Python script (`build.py`) to generate a static website from modular HTML content and templates. The site is output to the `docs/` directory.

## What does `build.py` do?

- **Combines HTML templates and content:**
  - Reads a main HTML template (`docs/src/page_template.html`).
  - Inserts content from modular *_body.html files into the template.
- **Generates main site pages:**
  - Processes `content/index_body.html`, `content/blog_body.html`, and `content/projects_body.html` to create `docs/index.html`, `docs/blog.html`, and `docs/projects.html`.
- **Generates blog post pages:**
  - Reads all HTML files in `content/blogs/` and wraps them in the main template, outputting to `docs/blogs/`.
- **Builds a static blog list:**
  - Extracts blog post titles and dates from each blog HTML file.
  - Inserts a static list of blog posts into the blog page, replacing a placeholder JavaScript block.
- **Cleans up old files:**
  - Removes any previously generated HTML files in `docs/` and `docs/blogs/` that are no longer present in the source content.
- **Adjusts asset paths:**
  - Ensures all links and asset references (CSS, JS, etc.) are correct for both main pages and blog pages.

## Pages, templates and settings

- `docs/index.html` is the home page: just the name, the nav and the crow. It is built from `docs/src/home_template.html` and has no body file. Clicking the name goes to the about page.
- `about`, `blog`, `projects`, `contact` and `thanks` are built from `content/<page>_body.html` inside `docs/src/page_template.html`.
- Shared pieces (head, nav links, crow) live in `docs/src/partials/` and are inserted with `{{head}}`, `{{nav_links}}`, `{{crow}}`.
- The Discord profile link, the contact form email and the site URL are set in the `SITE` dict at the top of `build.py`; use `{{discord_url}}`, `{{contact_email}}` or `{{site_url}}` in any page.
- The contact form posts to [FormSubmit](https://formsubmit.co), which works with plain HTML. The first message sent triggers a confirmation email to the target address.

### No-JavaScript rule

The site must keep working with JavaScript disabled. Without JS the theme follows the system setting (the toggle is hidden), the crow's "Caw!" bubble still appears (it is pure CSS), and the contact form is a normal HTML form. JS only adds the theme toggle and the crow's extras.

### The crow

- The crow is an inline SVG puppet (`docs/src/partials/crow.html`): body, head, folded wing, flying wing and two legs, drawn after the Font Awesome crow; the lower half of the beak opens. Without JS it is a still crow, and its "Caw!" bubble shows on hover and once after load.
- `docs/src/crow.js` animates it frame by frame:
  - home: flies in from the corner, lands by "nicolas.", picks up the dot, carries it below the nav, drops it, caws, then pecks at it, looks around, preens or scratches;
  - other pages: lives in the bottom-left corner (preens, hops, turns, pecks the ground, scratches, caws);
  - about: perches on the photo frame; blog: stands left of the last post and now and then jumps to the post above or below;
  - projects: flies to the footer and pecks the letters of "Gabriel Vérité" and "Nicolas Abril" (one name, then the other, in a random order), knocking some down; it only stands on letters still there, pecks while hovering when it must, and goes back to its corner once every letter is down;
  - contact: stands by the Send button pecking it, and sometimes flies to the top edge of the message box to peck the text, now and then eating a letter (it becomes a space; never while the visitor is typing);
  - between pages it flies from where it was on the previous page (position kept in `sessionStorage` for a few seconds).
- When replacing `docs/src/sounds/caw.mp3`, bump the `?v=` number in `crow.js` so browsers don't keep the old file cached.
- Clicking the crow makes it caw (bubble, open beak and `docs/src/sounds/caw.mp3`) as soon as it finishes its current move. On its own, the home crow caws with sound once after putting the dot down; browsers may block that sound until the visitor has clicked or pressed a key.
- With "reduce motion" turned on in the system, the crow stays still.
- The about page has a photo box (`content/about_body.html`); replace the placeholder with an `<img>` to add the photo.

## How are the *_body.html files processed?

- Each main page (index, blog, projects) has a corresponding *_body.html file in the `content/` directory.
- The script reads the body file, then injects its content into the main template immediately after the closing `</nav>` tag.
- For the blog page, the script replaces a specific JavaScript block with a static, server-generated list of blog posts.
- The final HTML is written to the appropriate file in the `docs/` directory.

---

## CSS Classes and IDs: How to Use the Site's Aesthetic

Below is a complete list of the main CSS classes and IDs used in this project, with explanations of their function and how to use them to create content with the same look and feel.

### Main Navigation
- `.main-nav`  
  Main navigation bar, horizontal, with spacing and border.
- `.nav-left`  
  Left side of the navigation (usually the logo or site name).
- `.nav-right`  
  Right side of the navigation (links, buttons, icons).

### Content and Layout
- `.info-rectangle`  
  Highlighted block for information, projects, or notices. Has border, padding, and background.
- `.project-separator`  
  Horizontal line to separate projects or sections.
- `.grid`  
  Flexible grid layout, automatically adjusts the number of columns.

### Blog
- `.blog-post`  
  Blog post container. Has border, padding, and background.
- `.post-date`  
  Post date, usually at the top of the post, with a different color.
- `.signature`  
  Author signature, right-aligned and italic.

### Footer
- `.site-footer`  
  Site footer, centered.
- `.footer-content`  
  Inner container for the footer, uses flexbox for alignment.
- `.footer-signature`  
  Signature in the footer, usually with an icon.
- `.footer-github-quote`  
  Phrase or link to GitHub in the footer.

### Blog List
- `#blog-list-container`  
  Container for the blog post list, with border and padding.
- `#blog-list`  
  Blog post list (ul), no default markers.
- `#blog-list li`  
  Blog post list item, with spacing and bottom border.
- `#blog-list .date`  
  Post date in the list, lighter color and smaller size.

### Utilities
- `.width-min`  
  Sets minimum width for an element.
- `.width-auto`  
  Sets automatic (100%) width for an element.

### Main IDs
- `#theme-toggle`  
  Button to toggle between light/dark theme.
- `#theme-icon`  
  Icon inside the theme toggle button.
- `#crow-tooltip`  
  Custom tooltip, appears when interacting with the crow icon.
- `#introduction`  
  Section title for introduction.
- `#articles`  
  Section title for projects.
- `#blog-post-title`  
  Blog post title.
- `#blog-list-container`  
  (already listed above)
- `#blog-list`  
  (already listed above)

---

## How to Use These Classes and IDs

- **Use the existing classes and IDs:** Structure your HTML using these classes (`main-nav`, `info-rectangle`, `blog-post`, etc.) to ensure the CSS is applied correctly.
- **No need to create new classes:** The system already covers navigation, lists, posts, footer, tooltips, grids, etc. Just use the classes/IDs as shown in the examples below.
- **Leverage CSS variables:** If you want to change colors or spacing, edit the variables at the top of `index.css`.
- **For new posts or sections:**
  - Use `<div class="blog-post">...</div>` for posts.
  - Use `<div class="info-rectangle">...</div>` for highlighted blocks.
  - For lists, use `<ul id="blog-list">...</ul>` and follow the item pattern.
- **For interactivity (dark/light theme):**
  Include the button `<button id="theme-toggle">` and the icon `<i id="theme-icon">` to toggle themes.
- **For section titles:**
  Use `<h2 id="introduction">`, `<h2 id="articles">`, or `<h2 id="blog-post-title">` as appropriate.

### Example HTML Structure

```html
<nav class="main-nav">
  <div class="nav-left">Logo</div>
  <div class="nav-right">
    <a href="#">Link</a>
    <button id="theme-toggle"><i id="theme-icon" class="fas fa-moon"></i></button>
  </div>
</nav>

<div class="info-rectangle">
  <h3>Title</h3>
  <p>Highlighted content.</p>
</div>

<div class="blog-post">
  <div class="post-date">May 1, 2024</div>
  <h2 id="blog-post-title">Post Title</h2>
  <p>Post text...</p>
  <span class="signature">– author</span>
</div>

<div id="blog-list-container">
  <ul id="blog-list">
    <li>
      <a href="blogs/example.html">Post Title</a>
      <span class="date">May 1, 2024</span>
    </li>
    <!-- more posts -->
  </ul>
</div>

<footer class="site-footer">
  <div class="footer-content">
    <span class="footer-signature"><i class="fas fa-feather-alt"></i> Crafted by ...</span>
    <span class="footer-github-quote">View Source <i class="fab fa-github"></i></span>
  </div>
</footer>

<span id="crow-tooltip">Tooltip text</span>
```

---

## Summary Table of Classes/IDs and Their Functions

| Class/ID                | Function/Description                                 |
|-------------------------|-----------------------------------------------------|
| `.main-nav`             | Main navigation bar                                 |
| `.nav-left`             | Left side of navigation                             |
| `.nav-right`            | Right side of navigation                            |
| `.info-rectangle`       | Highlighted information block                       |
| `.project-separator`    | Section/project separator line                      |
| `.grid`                 | Flexible grid layout                                |
| `.blog-post`            | Blog post container                                |
| `.post-date`            | Blog post date                                      |
| `.signature`            | Author signature                                    |
| `.site-footer`          | Site footer                                         |
| `.footer-content`       | Footer container                                    |
| `.footer-signature`     | Footer signature                                    |
| `.footer-github-quote`  | GitHub phrase/link in footer                        |
| `#theme-toggle`         | Theme toggle button                                 |
| `#theme-icon`           | Icon inside theme toggle                            |
| `#crow-tooltip`         | Custom tooltip                                      |
| `#introduction`         | Introduction section title                          |
| `#articles`             | Projects section title                              |
| `#blog-post-title`      | Blog post title                                     |
| `#blog-list-container`  | Blog post list container                            |
| `#blog-list`            | Blog post list                                      |
| `.width-min`            | Utility: minimum width                              |
| `.width-auto`           | Utility: automatic (100%) width                    |

---

## Customization

- To add a new blog post, create a new HTML file in `content/blogs/`.
- To change the layout, edit `docs/src/page_template.html`.
- To update styles, edit the CSS files in `docs/src/`.
- **To create a new main page (_body.html):**
  - Create a new HTML file in the `content/` directory, following the naming pattern (e.g., `about_body.html`).
  - Structure your content using the CSS classes and IDs described above (such as `info-rectangle`, `main-nav`, `blog-post`, etc.) to ensure your new page matches the site's visual style.
  - You can reference and reuse the classes from `docs/src/index.css` for consistent appearance. Once your new body file is ready, you can update `build.py` to include it in the build process if needed.

## Usage

1. **Install Python 3** (if not already installed).
2. Run the build script:
   ```sh
   python build.py
   ```
3. The generated site will be in the `docs/` directory.

## Directory Structure

```
content/
  index_body.html
  blog_body.html
  projects_body.html
  blogs/
    post1.html
    post2.html
    ...
docs/
  index.html
  blog.html
  projects.html
  blogs/
    post1.html
    post2.html
    ...
  src/
    index.css
    nav.css
    ...
``` 