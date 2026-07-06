import os
import re

UI_DIR = "ui/src"
API_DIR = "api"

def replace_in_file(filepath, pattern, replacement):
    with open(filepath, "r") as f:
        content = f.read()
    
    new_content = re.sub(pattern, replacement, content)
    
    if new_content != content:
        with open(filepath, "w") as f:
            f.write(new_content)
        print(f"Updated {filepath}")

# Let's revert hardcoded "https://docs.techfree.com" to use BRAND.docsUrl where possible, or just keep it as is if they meant something else.
# Actually, the user says: "take domain name dont hardcode may domain name check open the docks its better"
# Let's change BRAND.docsUrl to "https://docs.techfree.com"
replace_in_file("ui/src/constants/brand.ts", r'docsUrl: "", // Remove dograh docs link', 'docsUrl: "https://docs.techfree.com", // Docs link')

# In documentation.ts, let's make DOCS_BASE use BRAND.docsUrl
replace_in_file("ui/src/constants/documentation.ts", r'const DOCS_BASE = "https://docs\.techfree\.com";', 'import { BRAND } from "./brand";\n\nconst DOCS_BASE = BRAND.docsUrl;')

print("Done")
