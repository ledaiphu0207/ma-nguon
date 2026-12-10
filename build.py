"""Build the magazine, its offline manuscript and its downloadable source."""
from html import escape
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
dist = root / 'dist'
stories = json.loads((root / 'content.json').read_text())
art = json.loads((root / 'art.json').read_text())
times = ['00:00','00:45','01:30','02:30','04:00','05:15']
ids = ['loi-mo','nhung-cuoc-hen','ca-lam-dem','quan-khuya','khoang-lang','binh-minh']
types = ['Địa điểm','Gặp gỡ','Ca chợ đêm','Bếp khuya','Kiến trúc','Chợ hoa']
classes = ['intro','meetings','work','kitchen','quiet','dawn']
keys = ['intro','meetings','work','kitchen','quiet','dawn']
map_fragment = (root/'atlas.html').read_text()
canonical = 'https://thanh-pho-sau-0-gio-thai.h-i-ng-i-ngh-3215.chatgpt.site/'
intro = 'Sáu chương ghép thành một hành trình từ 00:00 đến 05:15 qua các bài báo về Hà Nội ở nhiều năm khác nhau. Mỗi mốc giờ dẫn vào một câu chuyện. Ngày ghi nhận và giờ hoạt động của từng địa điểm được ghi ngay trong chương.'
closing = 'Một chiếc ghế vàng có thể giữ chân ai đó suốt buổi tối. Với chị Minh Tâm, ngần ấy giờ là những chuyến xe phải kéo trước khi được về nhà. Đến khi một người ở Cầu Giấy chọn được bó hoa mang về đón Tết, người bán buôn ở Quảng Bá đã đi qua phần bận rộn nhất của buổi chợ. Trời sáng cùng một lúc trên những con phố ấy. Mỗi người lại đón buổi sáng từ một đầu khác của đêm.'
edition = 'Ấn bản chính thức · Hà Nội'


def attribution(image, markdown=False, include_license=False):
    page, author, kind, date, provider = (image[key] for key in ('page', 'author', 'kind', 'date', 'provider'))
    links = [(provider, page)]
    if image.get('license') and image.get('license_url'):
        if markdown or include_license:
            links.append((image['license'], image['license_url']))
    else:
        links.append(('Ảnh gốc', image['url']))
    if markdown:
        return ' · '.join([kind, author, date, *(f'[{label}]({url})' for label, url in links)])
    return ' · '.join([escape(kind), escape(author), escape(date),
                       *(f'<a href="{escape(url)}">{escape(label)}</a>' for label, url in links)])

def photo(i):
    image = art[i]
    name = image['stem']
    loading = 'eager' if i in (3, 4, 5) else 'lazy'
    photo_id = ' id="anh-ganh-pho"' if i == 3 else ''
    figure_attrs = f'{photo_id} style="--photo-ratio:{image["w"]}/{image["h"]}"'
    sizes = {
        4: '(max-width: 1408px) 100vw, 1280px',
        5: '(max-width: 850px) 100vw, (max-width: 1408px) 69vw, 880px',
    }.get(i, '(max-width: 700px) 100vw, 65vw')
    extra = ''
    if i < len(stories) and (label := stories[i].get('photo_source_label')):
        extra = f'<a class="photo-report" href="{escape(stories[i].get("photo_source_url",stories[i]["url"]))}">{escape(label)}</a>'
    return f"""<figure class="story-photo"{figure_attrs}><button class="zoom-photo" aria-label="Mở bộ ảnh · {escape(image["alt"])}" data-caption="{escape(image['caption'])} · {escape(image['kind'])} · {escape(image['author'])} · {escape(image['date'])}" data-full="./assets/{name}.webp"><img src="./assets/{name}.webp" srcset="./assets/{name}-small.webp {image['small_w']}w, ./assets/{name}.webp {image['w']}w" sizes="{sizes}" width="{image['w']}" height="{image['h']}" loading="{loading}" decoding="async" alt="{escape(image['alt'])}"><span aria-hidden="true" class="expand-mark">⤢</span></button><figcaption>{escape(image['caption'])} <span class="photo-credit">{attribution(image)}</span>{extra}</figcaption></figure>"""

archive_data = json.loads((root/'archive.json').read_text())
steps = ['01:00 · Xe tải xếp hàng chờ bốc hàng ở cửa chợ.', 'Người làm thuê nhận chuyến, xếp hàng lên xe kéo. Có xe hàng nặng 300–400 kg.', 'Qua dốc cửa chợ, người kéo phải dồn sức đưa xe lên. Gần sáng, ca kéo hàng mới dần kết thúc.']

def archive_panel():
    items = []
    for item in archive_data['photos']:
        v = {k:escape(str(val)) for k,val in item.items()}
        items.append(f'<article class="archive-item"><small>{v["period"]}</small><h4><a href="{v["url"]}">{v["title"]} ↗</a></h4><p>{v["caption"]}</p><small>Ảnh tư liệu · {v["credit"]} · {v["date"]} · <a href="{v["source"]}">Bài gốc</a></small></article>')
    video = archive_data['video']
    return f"""
    <aside class="archive pho-archive">
      <h3>Từ đôi quang gánh đến bàn làm phở</h3>
      <details class="archive-film" id="phim-tu-lieu-hang-chieu">
        <summary class="film-trigger">
          <span class="film-trigger-play" aria-hidden="true">▶</span>
          <span><strong>Xem phim tư liệu về gánh phở cũ</strong><small>{escape(video["credit"])} · 24/3/2019</small></span>
        </summary>
        <iframe loading="lazy" title="VTV24 · Gánh phở Hàng Chiếu năm 2019" src="{escape(video["embed"])}" allowfullscreen></iframe>
        <a class="film-external" href="{escape(video["url"])}">Mở phim trên YouTube</a>
      </details>
      <p>Ba ảnh cửa hàng mới mở tại Dân trí. Ngày ghi dưới ảnh là ngày đăng phóng sự.</p>
      <div class="archive-list">{"".join(items)}</div>
    </aside>
    """

def render(i,story):
    title,place,dek = [escape(story[k]) for k in ['title','place','dek']]
    head = f'<header class="story-heading"><p class="eyebrow"><time>{times[i]}</time> <span>{types[i]}</span></p><h2 class="chapter-heading" id="heading-{i}">{title}</h2><p class="place">{place}</p></header>'
    source = f'<p class="story-source">Theo <a href="{escape(story["url"])}">{escape(story["source"])}</a></p>'
    for item in story.get('extra_sources', []):
        source += f'<p class="story-source"><a href="{escape(item["url"])}">{escape(item["label"])}</a></p>'
    context = '<p class="report-context">'+escape(story['context'])+'</p>'
    lead = f'<p class="standfirst">{dek}</p>'
    copy = '<div class="reading-copy">'+''.join(f'<p>{escape(p)}</p>' for p in story['paragraphs'])+'</div>'
    if i == 5:
        for order, phrase in enumerate(('hai giờ sáng', 'bốn, năm giờ sáng')):
            copy = copy.replace(phrase, f'<span class="market-hour hour-{order}">{phrase}</span>', 1)
    body = f'<div class="story-text">{lead}{copy}{context}{source}</div>'
    if 'quotation' in story:
        fact = f'<figure class="fact quotation"><blockquote>“{escape(story["quotation"])}”</blockquote><figcaption>{escape(story["speaker"])}</figcaption></figure>'
    else:
        metric = story['display_fact']
        fact = f'<aside class="fact metric"><strong>{escape(metric["number"])}</strong><p>{escape(metric["label"])}</p></aside>' 
    pic = photo(i)
    if i in (1, 2, 3):
        media = f'<div class="chapter-media">{pic}{fact}</div>'
        layout = head + f'<div class="chapter-spread">{media}{body}</div>'
    elif i == 0:
        layout = head + body + fact + map_fragment
    elif i == 4:
        layout = (
            head + pic +
            f'<div class="closing-reading"><div class="story-text">{lead}{copy}</div>'
            f'<div class="chapter-sources">{fact}{context}{source}</div></div>'
        )
    else:
        layout = (
            head +
            f'<div class="dawn-opening">{pic}<div class="dawn-lead">{lead}{fact}</div></div>'
            f'<div class="closing-reading"><div class="story-text">{copy}</div>'
            f'<div class="chapter-sources">{context}{source}</div></div>'
        )
    if i == 2:
        layout += '<aside class="archive"><h3>Một chuyến kéo qua dốc</h3><ol class="haul-steps">'+''.join('<li>'+escape(step)+'</li>' for step in steps)+'</ol><p>Phóng sự của Nguyễn Hải · Dân trí · 20/10/2023.</p></aside>'
    if i == 3:
        layout += archive_panel()
    if story.get('transition'):
        layout += f'<p class="chapter-transition">{escape(story["transition"])}</p>'
    return f'<section id="{ids[i]}" class="feature feature-{i}" data-chapter="{keys[i]}" data-time="{times[i]}" data-title="{place}" aria-labelledby="heading-{i}"><div class="shell feature-grid">{layout}</div></section>'

audio_sources = json.loads((root/'audio-credits.json').read_text())
audio_note = 'Các lớp âm được cắt, phối và cân mức âm lượng theo cảnh kể. Bản thu tại phố cổ Hà Nội được ghi ngày 23/1/2017. Những âm thanh còn lại dùng để minh họa các hoạt động trong bài.'
audio_licenses = {'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/', 'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/'}
credit_items = ''.join(
    f'<li><a href="{url}">{escape(label)}</a> · {escape(author)} · <a href="{audio_licenses[license_name]}">{license_name}</a></li>'
    for author,label,url,license_name in audio_sources
)
audio_credits = f'<details class="audio-credits" id="nguon-am-thanh"><summary>Nguồn âm thanh</summary><p>{audio_note}</p><ul>{credit_items}</ul></details>'
image_licenses = ''.join(
    f'<li>{escape(stories[i]["place"])} · {attribution(image, include_license=True)}</li>'
    for i, image in enumerate(art) if image.get('license_url')
)
template = (root/'template.html').read_text()
for key,value in {'image_licenses':image_licenses, 'audio_credits': audio_credits, 'intro':escape(intro),'closing':escape(closing),'chapters':'\n'.join(render(i,s) for i,s in enumerate(stories)),'cover_caption':escape(art[0]['caption']),'cover_alt':escape(art[0]['alt']),'cover_credit':escape(art[0]['author']),'cover_attribution':attribution(art[0]),'cover_w':str(art[0]['w']),'cover_h':str(art[0]['h']),**{'title_'+str(i):escape(story['title']) for i,story in enumerate(stories)}}.items():
    template = template.replace('{{'+key+'}}',value)
if '{{' in template:
    raise ValueError('Unfilled template')
(dist/'index.html').write_text(template)
lines=['# Thành phố sau 0 giờ',edition,intro,f'[Đọc ấn bản chính thức]({canonical})','Sáu mốc giờ là trục kể chuyện. Từng chương ghi riêng thời gian và địa điểm của tư liệu.']
for time,s,img in zip(times,stories,art):
    lines.extend([f'## {time} · {s["title"]}',s['place'],s['dek'],*s['paragraphs'],s['fact'],s['context'],f'[{s["source"]}]({s["url"]})',img["caption"],attribution(img, markdown=True)])
    if s.get('photo_source_label'):
        lines.append(f'[{s["photo_source_label"]}]({s.get("photo_source_url",s["url"])})')
    lines.extend(f'[{item["label"]}]({item["url"]})' for item in s.get('extra_sources', []))
    if time == '01:30':
        lines.extend(steps)
    if time == '02:30':
        lines.extend(f'[{item["title"]}]({item["url"]}) · {item["caption"]} · {item["credit"]} · {item["date"]}' for item in archive_data['photos'])
        lines.append(f'[Gánh cũ · VTV24, 24/3/2019]({archive_data["video"]["url"]})')
    if s.get('transition'):
        lines.append(s['transition'])
lines.extend(['## Khi hoa về đến phố',closing,'Một đêm. Nhiều nhịp sống.'])
lines.extend(['## Nguồn âm thanh', audio_note])
lines.extend(f'- [{label}]({url}) · {author} · [{license_name}]({audio_licenses[license_name]})' for author,label,url,license_name in audio_sources)
(dist/'NOI-DUNG.md').write_text('\n\n'.join(lines)+'\n')
with ZipFile(dist/'ma-nguon.zip','w',ZIP_DEFLATED) as archive:
    for f in [*root.glob('*.py'),*root.glob('*.md'),*root.glob('*.html'),*root.glob('*.json'),*dist.rglob('*')]:
        if f.is_file() and f.suffix!='.zip':
            archive.write(f,f.relative_to(root))
