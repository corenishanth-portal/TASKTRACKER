package com.tasktracker.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.Crossfade
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.lifecycle.viewmodel.compose.viewModel
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.tasktracker.app.ui.auth.AuthScreen
import com.tasktracker.app.ui.auth.AuthViewModel
import com.tasktracker.app.ui.roles.RoleHomeScreen
import com.tasktracker.app.ui.theme.TaskTrackerTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            TaskTrackerTheme {
                val authViewModel: AuthViewModel = viewModel()
                val bootstrapState by authViewModel.bootstrapState.collectAsState()
                val currentUser by authViewModel.currentUser.collectAsState()
                val roster by authViewModel.staffRoster.collectAsState()
                val uiState by authViewModel.uiState.collectAsState()
                val scope = rememberCoroutineScope()

                Crossfade(targetState = currentUser, label = "authTransition") { user ->
                    if (user == null) {
                        AuthScreen(
                            bootstrapState = bootstrapState,
                            uiState = uiState,
                            onSignIn = authViewModel::signIn,
                            onCreateAccount = authViewModel::createAccount,
                            onClaimFirstAdmin = authViewModel::claimFirstAdmin,
                            onForgotPassword = authViewModel::sendPasswordReset,
                            onGoogleSignInClick = {
                                scope.launch {
                                    val webClientId = BuildConfig.GOOGLE_WEB_CLIENT_ID
                                    if (webClientId.isBlank()) return@launch
                                    val credentialManager = CredentialManager.create(this@MainActivity)
                                    val googleOption = GetGoogleIdOption.Builder()
                                        .setFilterByAuthorizedAccounts(false)
                                        .setServerClientId(webClientId)
                                        .build()
                                    val request = GetCredentialRequest.Builder()
                                        .addCredentialOption(googleOption)
                                        .build()
                                    val response = credentialManager.getCredential(this@MainActivity, request)
                                    val tokenCredential = GoogleIdTokenCredential.createFrom(response.credential.data)
                                    authViewModel.signInWithGoogle(tokenCredential.idToken)
                                }
                            }
                        )
                    } else {
                        RoleHomeScreen(
                            user = user,
                            roster = roster,
                            onAuthorizeStaff = authViewModel::authorizeStaff,
                            onToggleImportance = authViewModel::toggleImportance,
                            onRemoveStaff = authViewModel::removeStaff,
                            onSignOut = authViewModel::signOut
                        )
                    }
                }
            }
        }
    }
}
