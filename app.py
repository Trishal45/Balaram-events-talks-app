import time
import logging
import urllib.request
import ssl
import xml.etree.ElementTree as ET
from flask import Flask, render_template, jsonify, request
from bs4 import BeautifulSoup

app = Flask(__name__)

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Simple cache for release notes
# Cache format: {"timestamp": 0, "data": []}
CACHE_DURATION_SECS = 600  # 10 minutes cache
notes_cache = {
    "timestamp": 0,
    "data": []
}

def parse_xml_feed(xml_data):
    """
    Parses the Atom XML feed into a structured list of individual release items.
    """
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    
    for entry_idx, entry in enumerate(root.findall('atom:entry', ns)):
        date_str = entry.find('atom:title', ns).text
        updated_str = entry.find('atom:updated', ns).text
        content_elem = entry.find('atom:content', ns)
        
        content_html = content_elem.text if content_elem is not None else ""
        soup = BeautifulSoup(content_html, 'html.parser')
        h3s = soup.find_all('h3')
        
        if not h3s:
            # If no h3s, treat the entire content as a single entry
            text_content = soup.get_text().strip()
            entries.append({
                "id": f"entry_{entry_idx}_0",
                "date": date_str,
                "updated": updated_str,
                "type": "General",
                "html": content_html,
                "text": text_content
            })
            continue
            
        for h3_idx, h3 in enumerate(h3s):
            note_type = h3.get_text().strip()
            
            sibling_content = []
            sibling = h3.next_sibling
            while sibling and sibling.name != 'h3':
                sibling_content.append(str(sibling))
                sibling = sibling.next_sibling
                
            item_html = "".join(sibling_content).strip()
            item_soup = BeautifulSoup(item_html, 'html.parser')
            item_text = item_soup.get_text().strip()
            
            entries.append({
                "id": f"entry_{entry_idx}_{h3_idx}",
                "date": date_str,
                "updated": updated_str,
                "type": note_type,
                "html": item_html,
                "text": item_text
            })
            
    return entries

def fetch_release_notes(force=False):
    """
    Fetches the release notes XML and returns parsed objects.
    Uses in-memory cache unless force=True or cache has expired.
    """
    now = time.time()
    if not force and notes_cache["data"] and (now - notes_cache["timestamp"] < CACHE_DURATION_SECS):
        logger.info("Serving release notes from cache")
        return notes_cache["data"], False

    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    logger.info(f"Fetching fresh release notes from {url}")
    
    # Try standard fetch first, fall back to unverified ssl context if needed
    try:
        # standard open
        with urllib.request.urlopen(url, timeout=15) as response:
            xml_data = response.read()
    except Exception as e:
        logger.warning(f"Standard fetch failed ({e}). Retrying with SSL verification disabled.")
        context = ssl._create_unverified_context()
        with urllib.request.urlopen(url, context=context, timeout=15) as response:
            xml_data = response.read()

    parsed_entries = parse_xml_feed(xml_data)
    
    # Update cache
    notes_cache["timestamp"] = now
    notes_cache["data"] = parsed_entries
    
    return parsed_entries, True

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        entries, is_fresh = fetch_release_notes(force=force_refresh)
        return jsonify({
            "status": "success",
            "is_fresh": is_fresh,
            "count": len(entries),
            "data": entries
        })
    except Exception as e:
        logger.exception("Failed to fetch release notes")
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=8080)
