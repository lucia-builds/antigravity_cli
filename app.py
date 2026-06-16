from flask import Flask, jsonify, render_template
import urllib.request
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
import re
import html

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    try:
        # Fetch the feed
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
            
        root = ET.fromstring(xml_data)
        namespace = "{http://www.w3.org/2005/Atom}"
        entries = root.findall(f"{namespace}entry")
        
        parsed_entries = []
        
        for entry_idx, entry in enumerate(entries):
            title = entry.find(f"{namespace}title").text
            updated = entry.find(f"{namespace}updated").text
            
            link_elem = entry.find(f"{namespace}link")
            link = link_elem.attrib.get('href') if link_elem is not None else ""
            
            content_elem = entry.find(f"{namespace}content")
            content_html = content_elem.text if content_elem is not None else ""
            
            # Use BeautifulSoup to split by h3 tags
            soup = BeautifulSoup(content_html, 'html.parser')
            
            current_type = "Update"
            current_html_parts = []
            current_text_parts = []
            updates = []
            
            item_idx = 0
            
            for element in soup.contents:
                if element.name in ['h3', 'h2', 'h4']:
                    # If we have collected content for the previous item, save it
                    if current_html_parts or current_text_parts:
                        # Clean up text
                        text_content = "".join(current_text_parts).strip()
                        html_content = "".join(current_html_parts).strip()
                        updates.append({
                            "id": f"upd_{entry_idx}_{item_idx}",
                            "type": current_type,
                            "html": html_content,
                            "text": text_content
                        })
                        item_idx += 1
                        
                    current_type = element.get_text().strip()
                    current_html_parts = []
                    current_text_parts = []
                elif element.name is not None:
                    current_html_parts.append(str(element))
                    current_text_parts.append(element.get_text())
                elif isinstance(element, str) and element.strip():
                    current_html_parts.append(element)
                    current_text_parts.append(element)
            
            # Save the final update item for this entry
            if current_html_parts or current_text_parts:
                text_content = "".join(current_text_parts).strip()
                html_content = "".join(current_html_parts).strip()
                updates.append({
                    "id": f"upd_{entry_idx}_{item_idx}",
                    "type": current_type,
                    "html": html_content,
                    "text": text_content
                })
                
            parsed_entries.append({
                "date": title,
                "updated": updated,
                "link": link,
                "updates": updates
            })
            
        return {"success": True, "data": parsed_entries}
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    result = fetch_and_parse_feed()
    if result["success"]:
        return jsonify(result["data"])
    else:
        return jsonify({"error": result["error"]}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
