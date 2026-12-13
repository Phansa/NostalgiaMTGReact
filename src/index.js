import React from 'react';
import ReactDOM from 'react-dom';
import './index.css';
import App from './App';
import { unregister } from './registerServiceWorker';

ReactDOM.render(<App />, document.getElementById('root'));
// The 2018 build registered a caching service worker that can serve a stale page after a
// deploy. Remove it so visitors always get the current build.
unregister();
