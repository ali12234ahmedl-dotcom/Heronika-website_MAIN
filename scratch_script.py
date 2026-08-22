import re
with open(r'NexCore-MC\src\components\PublicChat.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
content = re.sub(r'label:\s*"([A-Z+ -]+)"', r'label: getLabel("\1")', content)
with open(r'NexCore-MC\src\components\PublicChat.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print("Done")
