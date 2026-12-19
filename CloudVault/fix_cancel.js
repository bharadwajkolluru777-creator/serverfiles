const fs = require('fs');
let html = fs.readFileSync('./public/index.html', 'utf8');

// Check existing cancel buttons
const cancelCount = (html.match(/onclick="cancelForgotPassword\(\)"/g) || []).length;
console.log('Already has cancelForgotPassword buttons:', cancelCount);

// Fix Cancel on step 1 - if it's currently switchTab('login')
if (html.includes("onclick=\"switchTab('login')\">Cancel</button>")) {
    html = html.replace("onclick=\"switchTab('login')\">Cancel</button>", "onclick=\"cancelForgotPassword()\">Cancel</button>");
    console.log('Fixed step 1 Cancel button');
}

// Fix Cancel on step 3 - if it's currently resetForgotPasswordState()
if (html.includes("onclick=\"resetForgotPasswordState()\">Cancel</button>")) {
    html = html.replace("onclick=\"resetForgotPasswordState()\">Cancel</button>", "onclick=\"cancelForgotPassword()\">Cancel</button>");
    console.log('Fixed step 3 Cancel button');
}

fs.writeFileSync('./public/index.html', html, 'utf8');
console.log('Done. Total cancel buttons:', (html.match(/cancelForgotPassword/g) || []).length);
