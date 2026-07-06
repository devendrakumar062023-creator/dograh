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

# For UI files, let's just remove any <a href="https://docs.dograh.com...">...</a> tags entirely
# since they don't have docs. Or replace "https://docs.dograh.com" with a dead link like "#".
# Let's replace "https://docs.dograh.com" with "#" as a quick fix, or better, remove the `a` tag contents.
# Actually, the user asked "why not our docs based on or domain". So maybe replace "dograh.com" with "techfree.com" for their docs?
# Let's replace "https://docs.dograh.com" with "https://docs.techfree.com".

for root, _, files in os.walk(UI_DIR):
    for file in files:
        if file.endswith(".tsx") or file.endswith(".ts"):
            replace_in_file(os.path.join(root, file), r'https://docs\.dograh\.com', 'https://docs.techfree.com')

for root, _, files in os.walk(API_DIR):
    for file in files:
        if file.endswith(".py") or file.endswith(".md"):
            replace_in_file(os.path.join(root, file), r'https://docs\.dograh\.com', 'https://docs.techfree.com')

print("Done")
