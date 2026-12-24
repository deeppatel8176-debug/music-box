import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { HomePage } from './pages/HomePage'
import { SongsPage } from './pages/SongsPage'
import { AlbumsPage, AlbumDetailPage } from './pages/AlbumsPage'
import { ArtistsPage, ArtistDetailPage } from './pages/ArtistsPage'
import { FoldersPage } from './pages/FoldersPage'
import { PlaylistDetailPage, PlaylistsPage } from './pages/PlaylistsPage'
import { FavouritesPage } from './pages/FavouritesPage'
import { MostPlayedPage, RecentlyPlayedPage } from './pages/HistoryPages'
import { SettingsPage } from './pages/SettingsPage'

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/songs" element={<SongsPage />} />
          <Route path="/albums" element={<AlbumsPage />} />
          <Route path="/albums/:artist/:album" element={<AlbumDetailPage />} />
          <Route path="/artists" element={<ArtistsPage />} />
          <Route path="/artists/:artist" element={<ArtistDetailPage />} />
          <Route path="/folders" element={<FoldersPage />} />
          <Route path="/playlists" element={<PlaylistsPage />} />
          <Route path="/playlists/:id" element={<PlaylistDetailPage />} />
          <Route path="/favourites" element={<FavouritesPage />} />
          <Route path="/recent" element={<RecentlyPlayedPage />} />
          <Route path="/most-played" element={<MostPlayedPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
