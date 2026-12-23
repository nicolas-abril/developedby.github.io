#!/usr/bin/env python3
import os
import re
from datetime import datetime

# --- Site settings: edit these -------------------------------------------
SITE = {
    'discord_url': 'https://discord.com/users/204040567859052544',  # nav icon + contact page
    'contact_email': 'CONTACT_EMAIL',       # FormSubmit target (email or FormSubmit alias)
    'site_url': 'https://nicolas.net.br',   # used for the post-submit redirect
}
# ---------------------------------------------------------------------------

SRC_DIR = os.path.join('docs', 'src')
PAGE_TEMPLATE_PATH = os.path.join(SRC_DIR, 'page_template.html')
HOME_TEMPLATE_PATH = os.path.join(SRC_DIR, 'home_template.html')
PARTIALS_DIR = os.path.join(SRC_DIR, 'partials')

# Pages wrapped in the regular template (nav on top, crow in the corner).
BODY_FILES = {
    'about': os.path.join('content', 'about_body.html'),
    'blog': os.path.join('content', 'blog_body.html'),
    'projects': os.path.join('content', 'projects_body.html'),
    'contact': os.path.join('content', 'contact_body.html'),
    'thanks': os.path.join('content', 'thanks_body.html'),
}
OUTPUT_DIR = 'docs'
BLOGS_SRC_DIR = os.path.join('content', 'blogs')  # Where to read blog sources
BLOGS_OUT_DIR = os.path.join('docs', 'blogs')  # Where to write generated blog pages

PAGE_NAMES = '|'.join(['index', *BODY_FILES.keys()])

os.makedirs(BLOGS_OUT_DIR, exist_ok=True)


def read(path):
    with open(path, 'r', encoding='utf-8') as f:
        return f.read()


def render(text, values):
    # Replace {{name}} placeholders; values may themselves contain placeholders.
    for _ in range(3):
        text = re.sub(r'\{\{(\w+)\}\}', lambda m: values.get(m.group(1), m.group(0)), text)
    return text


PARTIALS = {
    name[:-len('.html')]: read(os.path.join(PARTIALS_DIR, name)).rstrip('\n')
    for name in os.listdir(PARTIALS_DIR) if name.endswith('.html')
}


def clean_output(generated_main, generated_blogs):
    # Remove .html files in OUTPUT_DIR not in generated_main
    for fname in os.listdir(OUTPUT_DIR):
        if fname.endswith('.html') and fname not in generated_main:
            os.remove(os.path.join(OUTPUT_DIR, fname))
    # Remove .html files in BLOGS_OUT_DIR not in generated_blogs
    for fname in os.listdir(BLOGS_OUT_DIR):
        if fname.endswith('.html') and fname not in generated_blogs:
            os.remove(os.path.join(BLOGS_OUT_DIR, fname))


def adjust_paths(html, is_blog=False):
    # Main pages live in docs/, blog pages in docs/blogs/.
    prefix = '../' if is_blog else ''
    html = re.sub(r'(href|src)="(\.\./)*src/', rf'\1="{prefix}src/', html)
    html = re.sub(rf'href="({PAGE_NAMES})\.html"', rf'href="{prefix}\1.html"', html)
    if is_blog:
        html = re.sub(r'href="blogs/', 'href="', html)
    return html


def write_page(template, body_content, output_path, is_blog=False, page=''):
    values = {**SITE, **PARTIALS, 'content': body_content, 'page': page}
    html = adjust_paths(render(template, values), is_blog=is_blog)
    with open(output_path, 'w', encoding='utf-8') as out:
        out.write(html)
    print(f'Generated {output_path}')


def extract_blog_info(blog_path):
    html = read(blog_path)
    date_match = re.search(r'<div class="post-date">(.*?)</div>', html)
    date = date_match.group(1).strip() if date_match else ''
    title_match = re.search(r'<h2[^>]*>(.*?)</h2>', html)
    title = title_match.group(1).strip() if title_match else os.path.splitext(os.path.basename(blog_path))[0]
    return {'filename': os.path.basename(blog_path), 'name': title, 'date': date}


def generate_blog_list():
    blogs = [extract_blog_info(os.path.join(BLOGS_SRC_DIR, f))
             for f in os.listdir(BLOGS_SRC_DIR) if f.endswith('.html')]
    try:
        blogs.sort(key=lambda x: datetime.strptime(x['date'], '%B %d, %Y'), reverse=True)
    except Exception:
        pass
    items = [f'<li><a href="blogs/{b["filename"]}">{b["name"]}</a> <span class="date">{b["date"]}</span></li>' for b in blogs]
    return '\n'.join(items)


def main_pages():
    template = read(PAGE_TEMPLATE_PATH)
    generated = []
    for page, body_path in BODY_FILES.items():
        body_content = read(body_path)
        if page == 'blog':
            # Replace JS block with static blog list
            body_content = re.sub(
                r'<script>[\s\S]*?</script>\s*<h2 id="introduction">Blog Posts:</h2>\s*<div id="blog-list-container">\s*<ul id="blog-list"></ul>\s*</div>',
                f'<h2 id="introduction">Blog Posts:</h2>\n<div id="blog-list-container">\n  <ul id="blog-list">\n{generate_blog_list()}\n  </ul>\n</div>',
                body_content,
                flags=re.MULTILINE
            )
        write_page(template, body_content, os.path.join(OUTPUT_DIR, f'{page}.html'), page=page)
        generated.append(f'{page}.html')

    write_page(read(HOME_TEMPLATE_PATH), '', os.path.join(OUTPUT_DIR, 'index.html'))
    generated.append('index.html')
    return generated


def blog_pages():
    template = read(PAGE_TEMPLATE_PATH)
    generated = []
    for fname in os.listdir(BLOGS_SRC_DIR):
        if fname.endswith('.html'):
            body = read(os.path.join(BLOGS_SRC_DIR, fname))
            write_page(template, body, os.path.join(BLOGS_OUT_DIR, fname), is_blog=True, page='post')
            generated.append(fname)
    return generated


def main():
    generated_main = main_pages()
    generated_blogs = blog_pages()
    clean_output(generated_main, generated_blogs)


if __name__ == '__main__':
    main()
