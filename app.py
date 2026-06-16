import xml.etree.ElementTree as ET
import urllib.request
import re
import html
import time
import logging
from flask import Flask, jsonify, render_template, request

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)

# Simple in-memory cache
# Holds: {'releases': [...], 'last_updated': timestamp}
feed_cache = {
    'releases': None,
    'last_updated': 0
}
CACHE_DURATION_SECS = 3600  # 1 hour

namespaces = {'atom': 'http://www.w3.org/2005/Atom'}

def fetch_and_parse_feed():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    logger.info(f"Fetching BigQuery release notes feed from {url}")
    
    req = urllib.request.Request(
        url, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AntigravityReleaseFetcher/1.0'}
    )
    
    with urllib.request.urlopen(req) as response:
        xml_data = response.read()
    
    root = ET.fromstring(xml_data)
    
    entries = []
    # Parse each entry in the feed
    for entry_el in root.findall('atom:entry', namespaces):
        title_el = entry_el.find('atom:title', namespaces)
        date_str = title_el.text.strip() if title_el is not None else ""
        
        id_el = entry_el.find('atom:id', namespaces)
        entry_id = id_el.text.strip() if id_el is not None else ""
        
        updated_el = entry_el.find('atom:updated', namespaces)
        updated_str = updated_el.text.strip() if updated_el is not None else ""
        
        link_el = entry_el.find('atom:link', namespaces)
        link_href = ""
        if link_el is not None:
            link_href = link_el.attrib.get('href', '')
            
        content_el = entry_el.find('atom:content', namespaces)
        content_html = content_el.text if content_el is not None else ""
        
        if not content_html:
            continue
            
        # Parse individual items in the content
        # Google release notes format: <h3>Type</h3> followed by HTML content
        pattern = re.compile(r'<h3>(.*?)</h3>(.*?)(?=<h3>|$)', re.DOTALL | re.IGNORECASE)
        matches = pattern.findall(content_html)
        
        for idx, (item_type, item_body) in enumerate(matches):
            item_type = item_type.strip()
            item_body = item_body.strip()
            
            # Clean HTML to get text preview (strip tags)
            plain_text = re.sub(r'<[^>]+>', '', item_body)
            plain_text = re.sub(r'\s+', ' ', plain_text).strip()
            plain_text = html.unescape(plain_text)
            
            # Create a unique ID for this specific release note item
            # Example: june_15__2026_feature_0
            clean_date_id = re.sub(r'[^a-zA-Z0-9]', '_', date_str).lower()
            clean_type_id = item_type.lower()
            unique_item_id = f"{clean_date_id}_{clean_type_id}_{idx}"
            
            entries.append({
                'id': unique_item_id,
                'date': date_str,
                'updated': updated_str,
                'type': item_type,
                'html': item_body,
                'text': plain_text,
                'link': link_href
            })
            
    logger.info(f"Successfully parsed {len(entries)} items from BigQuery release notes")
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    # Check if cache is valid and we are not forcing refresh
    if not force_refresh and feed_cache['releases'] is not None and (current_time - feed_cache['last_updated'] < CACHE_DURATION_SECS):
        logger.info("Serving releases from cache")
        return jsonify({
            'status': 'success',
            'last_updated': feed_cache['last_updated'],
            'releases': feed_cache['releases']
        })
        
    try:
        releases = fetch_and_parse_feed()
        feed_cache['releases'] = releases
        feed_cache['last_updated'] = current_time
        return jsonify({
            'status': 'success',
            'last_updated': current_time,
            'releases': releases
        })
    except Exception as e:
        logger.error(f"Error fetching or parsing feed: {str(e)}")
        # If we have cache, fall back to it with error status/warning
        if feed_cache['releases'] is not None:
            return jsonify({
                'status': 'warning',
                'message': f"Failed to refresh data: {str(e)}. Serving cached copy.",
                'last_updated': feed_cache['last_updated'],
                'releases': feed_cache['releases']
            })
        else:
            return jsonify({
                'status': 'error',
                'message': f"Failed to retrieve release notes: {str(e)}",
                'releases': []
            }), 500

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5001, debug=True)
